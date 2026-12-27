import * as THREE from "three";
import { bookletTexture, cdTexture, grooveTextures, meterTexture, slipmatTexture, tapeTexture, windowTexture, wrapTexture, hingeTexture } from "./print";
import type { Sleeve } from "../stock";

export const LP = 0.315;
const THICK = 0.0036;

/** A sleeve standing on its bottom edge: edges, front, back. */
export function sleeveGeometry(w = LP, h = LP, t = THICK): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, t).translate(0, h / 2, 0);
  g.clearGroups();
  g.addGroup(0, 24, 0);
  g.addGroup(24, 6, 1);
  g.addGroup(30, 6, 2);
  return g;
}

type Shaded = THREE.MeshStandardMaterial & { shade: { value: number } };
let wrap: THREE.Texture | null = null;
/**
 * Printed card. `shade` darkens it toward the bottom, the way a sleeve sinks into a full crate.
 * `wrapped` puts it in shrink wrap: a clear skin with a few creases that catches the lamps.
 */
export function paper(map: THREE.Texture | null, rough = 0.55, wrapped = false, wrinkle = 0.24): Shaded {
  const base = { map, color: map ? 0xffffff : 0x2a2130, roughness: rough, metalness: 0, envMapIntensity: wrapped ? 0.34 : 0.22 };
  const m = (wrapped
    ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: wrinkle > 0.2 ? 0.7 : 0.4, clearcoatRoughness: 0.2, clearcoatNormalMap: (wrap ??= wrapTexture()), clearcoatNormalScale: new THREE.Vector2(wrinkle, wrinkle) })
    : new THREE.MeshStandardMaterial(base)) as Shaded;
  m.shade = { value: 0 };
  m.customProgramCacheKey = () => "paper";
  m.onBeforeCompile = (s) => {
    s.uniforms.uShade = m.shade;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uShade;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n#ifdef USE_MAP\nfloat deep = mix(1.0, 0.16 + 0.84 * smoothstep(-0.1, 0.85, vMapUv.y), uShade);\ndiffuseColor.rgb *= deep;\n#endif")
      .replace("#include <opaque_fragment>", "#ifdef USE_MAP\noutgoingLight *= mix(1.0, deep, 0.6);\n#endif\n#include <opaque_fragment>");
  };
  return m;
}

const R_IN = 0.05, R_OUT = 0.151;
/** Ring in polar UVs, so the grooves and their streaks of light run around the record. */
function ring(rIn: number, rOut: number, seg: number, y: number, up: boolean): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(c * rIn, y, s * rIn, c * rOut, y, s * rOut);
    uv.push(i / seg, 0, i / seg, 1);
    nor.push(0, up ? 1 : -1, 0, 0, up ? 1 : -1, 0);
    if (i < seg) {
      const k = i * 2;
      if (up) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      else idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export interface Disc {
  root: THREE.Group;
  setLabel: (t: THREE.Texture | null) => void;
}
export function makeDisc(): Disc {
  const root = new THREE.Group();
  const { color, rough } = grooveTextures();
  const vinyl = new THREE.MeshPhysicalMaterial({ map: color, roughnessMap: rough, roughness: 0.95, metalness: 0.15, anisotropy: 0.9, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 1.5 });
  const label = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.75, envMapIntensity: 0.5 });
  const T = 0.0012;
  for (const up of [true, false]) {
    root.add(new THREE.Mesh(ring(R_IN, R_OUT, 128, up ? T : -T, up), vinyl));
    const l = new THREE.Mesh(new THREE.CircleGeometry(R_IN, 64), label);
    l.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    l.position.y = up ? T + 0.0001 : -T - 0.0001;
    root.add(l);
  }
  root.add(new THREE.Mesh(new THREE.CylinderGeometry(R_OUT, R_OUT, T * 2, 128, 1, true), new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.4 })));
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, T * 2 + 0.0008, 20), new THREE.MeshBasicMaterial({ color: 0x0a080c }));
  root.add(hole);
  return {
    root,
    setLabel(t) {
      label.map = t;
      label.color.set(t ? 0xffffff : 0xd9a441);
      label.needsUpdate = true;
    },
  };
}

/** Platter and tonearm; the plinth itself is part of the baked shop. */
export function makeTurntable() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9c6cf, metalness: 1, roughness: 0.28, envMapIntensity: 1.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x141117, roughness: 0.6 });
  const platter = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.153, 0.156, 0.018, 96), steel);
  body.position.y = 0.009;
  platter.add(body);
  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0035, 0.004, 0.002), black, 96);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    m.makeRotationY(-a).setPosition(Math.cos(a) * 0.1548, 0.009, Math.sin(a) * 0.1548);
    dots.setMatrixAt(i, m);
  }
  platter.add(dots);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.149, 0.149, 0.002, 64), new THREE.MeshStandardMaterial({ color: 0x1d1226, roughness: 0.95 }));
  mat.position.y = 0.019;
  const art = new THREE.Mesh(new THREE.CircleGeometry(0.148, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slipmatTexture(), roughness: 0.95, envMapIntensity: 0.3 }));
  art.position.y = 0.0201;
  platter.add(mat, art);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0036, 0.014, 16), steel);
  pin.position.y = 0.027;
  platter.add(pin);

  const arm = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b181f, metalness: 0.6, roughness: 0.35, envMapIntensity: 1.3 });
  const at = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.y = y;
    return o;
  };
  arm.add(at(new THREE.CylinderGeometry(0.027, 0.03, 0.016, 48), dark, -0.034), at(new THREE.CylinderGeometry(0.0225, 0.0225, 0.014, 48), steel, -0.02), at(new THREE.CylinderGeometry(0.0125, 0.0145, 0.02, 32), dark, -0.004));
  const swing = new THREE.Group();
  const L = 0.225;
  // the S in the tube, straight out of the pivot and angled in at the head
  const bend = new THREE.CatmullRomCurve3([[-0.012, 0], [0.03, 0], [0.075, 0.0075], [0.115, 0.0085], [0.155, -0.002], [0.185, -0.004], [L - 0.012, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(bend, 56, 0.0031, 14), steel);
  const ring = (r: number, w: number, x: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 36).rotateZ(Math.PI / 2).translate(x, 0, 0), m);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0022, 12, 40).rotateY(Math.PI / 2), steel);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0035, 0.0165).translate(L - 0.002, 0.0002, 0), dark);
  const lift = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0009, 8, 20, Math.PI * 0.9).rotateX(Math.PI / 2).translate(L + 0.008, 0.0004, 0.0115), steel);
  const cart = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.0085, 0.0125).translate(L, -0.0062, 0), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.35, metalness: 0.5 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0014, 0.006, 8).rotateX(Math.PI).translate(L + 0.004, -0.0135, 0), steel);
  swing.add(tube, ring(0.0045, 0.012, L - 0.028, steel), ring(0.0042, 0.052, -0.03, steel), ring(0.0145, 0.022, -0.048, steel), ring(0.0148, 0.004, -0.0365, dark), ring(0.0118, 0.006, -0.061, dark), yoke, shell, lift, cart, tip);
  arm.add(swing);
  return { platter, arm, swing, length: L };
}

export function makeTape() {
  const root = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x26222b, roughness: 0.5 });
  const face = new THREE.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.6 });
  const W = 0.102, H = 0.064;
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.012), [shell, shell, shell, shell, face, shell]);
  root.add(box);
  const reels: THREE.Mesh[] = [];
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.5 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x0c0a0e });
  for (const x of [-0.0208, 0.0208]) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.0034, 0.0058, 24), white);
    r.position.set(x, -0.001, 0.0063);
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.0011, 0.0016), white);
      const a = (i / 6) * Math.PI * 2;
      t.position.set(Math.cos(a) * 0.003, Math.sin(a) * 0.003, 0.0001);
      t.rotation.z = a + Math.PI / 2;
      r.add(t);
    }
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.0036, 20), dark);
    hub.position.set(x, -0.001, 0.0062);
    root.add(hub, r);
    reels.push(r);
  }
  let map: THREE.Texture | null = null;
  return {
    root,
    reels,
    setTitle(title: string) {
      map?.dispose();
      face.map = map = tapeTexture(title);
      face.needsUpdate = true;
    },
  };
}

export function makeMeters() {
  const map = meterTexture();
  const face = new THREE.MeshBasicMaterial({ map, color: 0x6b5a48 });
  const root = new THREE.Group();
  const needles: THREE.Mesh[] = [];
  for (const x of [-0.039, 0.039]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.053), face);
    p.position.x = x;
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.0013, 0.036).translate(0, 0.018, 0), new THREE.MeshBasicMaterial({ color: 0x120a04 }));
    n.position.set(x, -0.0255, 0.0006);
    root.add(p, n);
    needles.push(n);
  }
  return { root, needles, face };
}

export interface JewelCase {
  root: THREE.Group;
  lid: THREE.Group;
  disc: THREE.Mesh;
  cover: THREE.MeshStandardMaterial;
}
export function makeCase(s: Sleeve, cover: THREE.Texture | null, low: boolean): JewelCase {
  const W = 0.142, H = 0.125;
  const root = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b181f, roughness: 0.35 });
  // clear plastic adds the light it reflects and nothing else, so the cover stays as printed
  const shine = { color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const clear = low
    ? new THREE.MeshStandardMaterial({ ...shine, roughness: 0.16, envMapIntensity: 0.5 })
    : new THREE.MeshPhysicalMaterial({ ...shine, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.55 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xb9b4c4, transparent: true, opacity: 0.4, roughness: 0.2, depthWrite: false });
  const tray = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.005), dark);
  tray.position.z = -0.0032;
  const well = new THREE.Mesh(new THREE.RingGeometry(0.061, 0.0622, 64), new THREE.MeshStandardMaterial({ color: 0x3a3541, roughness: 0.4 }));
  well.position.set(0.004, 0, -0.0005);
  const disc = new THREE.Mesh(
    new THREE.RingGeometry(0.0078, 0.0595, 96, 1),
    new THREE.MeshPhysicalMaterial({ map: cdTexture(s), color: 0xffffff, metalness: 0.75, roughness: 0.24, anisotropy: 0.7, iridescence: 0.35, iridescenceIOR: 1.35, iridescenceThicknessRange: [260, 420], envMapIntensity: 1.25, side: THREE.DoubleSide }),
  );
  disc.position.set(0.004, 0, 0.0004);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.003, 24).rotateX(Math.PI / 2), dark);
  hub.position.set(0.004, 0, 0.0008);
  const ringHub = new THREE.Mesh(new THREE.RingGeometry(0.0078, 0.018, 48), new THREE.MeshStandardMaterial({ color: 0xd9d7dc, roughness: 0.22, metalness: 0.95, envMapIntensity: 1.2 }));
  ringHub.position.set(0.004, 0, 0.0006);
  root.add(tray, well, disc, ringHub, hub);

  const lid = new THREE.Group();
  lid.position.set(-W / 2, 0, 0.0014);
  const front = paper(cover, 0.85);
  front.envMapIntensity = 0.08; // behind plastic: the lid does the shining, the print stays dark
  const sheet = new THREE.PlaneGeometry(0.1235, 0.1205);
  const art = new THREE.Mesh(sheet, front);
  art.position.set(W / 2 + 0.0062, 0, 0.0016);
  const inside = new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ map: bookletTexture(s), color: 0xe4dccb, roughness: 0.8, envMapIntensity: 0.2 }));
  inside.position.set(W / 2 + 0.0062, 0, 0.0014);
  inside.rotation.y = Math.PI;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.0105, H, 0.003), new THREE.MeshStandardMaterial({ map: hingeTexture(), roughness: 0.35, envMapIntensity: 0.6 }));
  spine.position.set(0.0056, 0, 0.001);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.0014), clear);
  pane.position.set(W / 2, 0, 0.0028);
  pane.renderOrder = 3;
  lid.add(art, inside, spine, pane);
  for (const [w, h, x, y] of [[W, 0.0011, W / 2, H / 2], [W, 0.0011, W / 2, -H / 2], [0.0011, H, W, 0], [0.0011, H, 0, 0]]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.0018), rim);
    e.position.set(x, y, 0.0028);
    e.renderOrder = 3;
    lid.add(e);
  }
  root.add(lid);
  return { root, lid, disc, cover: front };
}

/** The little lit window on the register. */
export function makeWindow(w: number, h: number) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const root = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  let said = "";
  return {
    root,
    say(text: string) {
      if (text === said) return;
      said = text;
      m.map?.dispose();
      m.map = windowTexture(text);
      m.color.setScalar(1.7);
      m.needsUpdate = true;
    },
  };
}

/** Lamp light hanging in the air under a shade. */
export function makeBeam(r1: number, r2: number, h: number, color: number, amount: number): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r1, r2, h, 48, 1, true).translate(0, -h / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmount: { value: amount } },
    vertexShader: "varying float vH; varying vec3 vN; varying vec3 vV; void main() { vH = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform vec3 uColor; uniform float uAmount; varying float vH; varying vec3 vN; varying vec3 vV; void main() { float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uColor * uAmount * e * vH * vH, 1.0); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 4;
  return o;
}

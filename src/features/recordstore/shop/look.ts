import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/**
 * The camera: what is lit glows, what you are not looking at falls out of focus,
 * and the picture is graded like film. Everything here works on the finished
 * frame, so the shop itself stays cheap to draw.
 */
const vert = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (uniforms: Record<string, THREE.IUniform>, frag: string, blending: THREE.Blending = THREE.NoBlending) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: `varying vec2 vUv;\n${frag}`, depthTest: false, depthWrite: false, blending, toneMapped: false });

const DEPTH = `
uniform sampler2D tDepth; uniform vec2 uNearFar; uniform vec4 uLens; // focus distance, strength, dead zone, most blur
float away(vec2 uv) {
  float z = texture2D(tDepth, uv).x;
  float d = uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x));
  return clamp((abs(1.0 / uLens.x - 1.0 / d) - uLens.z) * uLens.y, 0.0, uLens.w);
}`;

export interface Lens {
  focus: number;
  strength: number;
  dead: number;
  most: number;
}

export class Look {
  lens: Lens = { focus: 5, strength: 0, dead: 0.3, most: 1 };
  bloom = 0.75;
  /** 2: everything, 1: glow only, 0: straight to the screen */
  level: 0 | 1 | 2;
  private main: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private soft: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();
  private pick = pass({ tMap: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 1 } }, `
uniform sampler2D tMap; uniform vec2 uPx; uniform float uFirst;
vec3 at(float x, float y) { return min(texture2D(tMap, vUv + vec2(x, y) * uPx).rgb, vec3(12.0)); }
void main() {
  vec3 a = at(-2., 2.), b = at(0., 2.), c = at(2., 2.), d = at(-2., 0.), e = at(0., 0.), f = at(2., 0.), g = at(-2., -2.), h = at(0., -2.), i = at(2., -2.);
  vec3 j = at(-1., 1.), k = at(1., 1.), l = at(-1., -1.), m = at(1., -1.);
  vec3 s = e * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + m) * .125;
  if (uFirst > .5) { float v = max(s.r, max(s.g, s.b)); float t = clamp(v - .9, 0., .5); t = t * t / 2.0; s *= max(t, v - 1.15) / max(v, 1e-4); }
  gl_FragColor = vec4(s, 1.0);
}`);
  private grow = pass({ tMap: { value: null }, uPx: { value: new THREE.Vector2() }, uGain: { value: 1 } }, `
uniform sampler2D tMap; uniform vec2 uPx; uniform float uGain;
vec3 at(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uPx).rgb; }
void main() { gl_FragColor = vec4(uGain * (at(0., 0.) * 4. + (at(-1., 0.) + at(1., 0.) + at(0., 1.) + at(0., -1.)) * 2. + at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.)) / 16., 1.0); }`, THREE.AdditiveBlending);
  private weigh = pass({ tMap: { value: null }, tDepth: { value: null }, uNearFar: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector4() } }, `
uniform sampler2D tMap; ${DEPTH}
void main() { float k = away(vUv); gl_FragColor = vec4(min(texture2D(tMap, vUv).rgb, vec3(6.0)) * k, k); }`);
  private disc = pass({ tMap: { value: null }, uPx: { value: new THREE.Vector2() } }, `
uniform sampler2D tMap; uniform vec2 uPx;
void main() {
  vec4 s = texture2D(tMap, vUv);
  for (int i = 0; i < 18; i++) { float r = sqrt((float(i) + .7) / 18.0), a = float(i) * 2.39996; s += texture2D(tMap, vUv + vec2(cos(a), sin(a)) * r * uPx); }
  gl_FragColor = s / 19.0;
}`);
  private last = pass({
    tMap: { value: null }, tGlow: { value: null }, tSoft: { value: null }, tDepth: { value: null }, uNearFar: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector4() },
    uGlow: { value: 0 }, uSoft: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uGrain: { value: 0.022 },
  }, `
uniform sampler2D tMap, tGlow, tSoft; uniform float uGlow, uSoft, uTime, uAspect, uGrain; ${DEPTH}
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture2D(tMap, vUv).rgb;
  if (uSoft > .5) {
    vec4 s = texture2D(tSoft, vUv);
    float k = max(away(vUv), smoothstep(.45, 1.0, s.a) * .6 * step(.001, away(vUv)));
    c = mix(c, s.rgb / max(s.a, .002), smoothstep(0.0, .55, k) * step(.002, s.a));
  }
  c += texture2D(tGlow, vUv).rgb * uGlow;
  // grade: violet in the shadows, a little snap in the middle, a soft roof on the highlights
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.06);
  c += vec3(.0052, .0016, .0115) * (1.0 - smoothstep(0.0, .16, l));
  c = c * (.86 + .3 * smoothstep(0.0, .42, l));
  c = mix(c, 1.0 - exp(-(c - .62) / .38) * .38, step(.62, c));
  vec2 v = (vUv - .5) * vec2(mix(1.0, uAspect, .35), 1.0);
  c *= 1.0 - .5 * smoothstep(.3, 1.02, length(v) * 1.32);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - .055, step(.0031308, c));
  float n = rnd(gl_FragCoord.xy + fract(uTime) * 311.0) - .5;
  gl_FragColor = vec4(c + n * uGrain * (1.0 - .55 * l), 1.0);
}`);

  constructor(private r: THREE.WebGLRenderer, private low: boolean) {
    this.level = r.extensions.has("EXT_color_buffer_float") || r.extensions.has("EXT_color_buffer_half_float") ? 2 : 0;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const small = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    for (let i = 0; i < (low ? 5 : 6); i++) this.mips.push(small());
    for (let i = 0; i < 2; i++) this.soft.push(small());
  }

  size(w: number, h: number) {
    w = Math.max(8, Math.round(w));
    h = Math.max(8, Math.round(h));
    this.main.setSize(w, h);
    const k = Math.min(1, 1100 / h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, Math.round((w * k) / 2 ** (i + 1))), Math.max(2, Math.round((h * k) / 2 ** (i + 1)))));
    const q = Math.min(0.5, (this.low ? 360 : 520) / h);
    this.soft.forEach((m) => m.setSize(Math.round(w * q), Math.round(h * q)));
  }

  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.quad.render(this.r);
  }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, time: number) {
    const r = this.r;
    if (!this.level) return r.render(scene, cam);
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    const auto = r.autoClear;
    r.autoClear = false;
    const map = this.main.texture, depth = this.main.depthTexture, last = this.last.uniforms;
    // glow
    let from: THREE.WebGLRenderTarget = this.main;
    this.mips.forEach((m, i) => {
      this.pick.uniforms.tMap.value = from.texture;
      this.pick.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
      this.pick.uniforms.uFirst.value = i ? 0 : 1;
      this.run(this.pick, m);
      from = m;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      const m = this.mips[i];
      this.grow.uniforms.tMap.value = m.texture;
      this.grow.uniforms.uPx.value.set(1 / m.width, 1 / m.height);
      this.grow.uniforms.uGain.value = 0.86;
      this.run(this.grow, this.mips[i - 1]);
    }
    // focus
    const { focus, strength, dead, most } = this.lens, soft = this.level > 1 && strength > 0.01;
    for (const u of [this.weigh.uniforms, last]) {
      u.tDepth.value = depth;
      u.uNearFar.value.set(cam.near, cam.far);
      u.uLens.value.set(focus, strength, dead, most);
    }
    if (soft) {
      const [a, b] = this.soft;
      this.weigh.uniforms.tMap.value = map;
      this.run(this.weigh, a);
      const rad = this.low ? 7 : 9;
      this.disc.uniforms.tMap.value = a.texture;
      this.disc.uniforms.uPx.value.set(rad / a.width, rad / a.height);
      this.run(this.disc, b);
      this.disc.uniforms.tMap.value = b.texture;
      this.disc.uniforms.uPx.value.set((rad * 0.45) / a.width, (rad * 0.45) / a.height);
      this.run(this.disc, a);
      last.tSoft.value = a.texture;
    }
    last.tMap.value = map;
    last.tGlow.value = this.mips[0].texture;
    last.uGlow.value = this.bloom;
    last.uSoft.value = soft ? 1 : 0;
    last.uTime.value = time;
    last.uAspect.value = this.main.width / this.main.height;
    this.run(this.last, null);
    r.autoClear = auto;
  }

  dispose() {
    [this.main, ...this.mips, ...this.soft].forEach((t) => t.dispose());
    this.main.depthTexture?.dispose();
    [this.pick, this.grow, this.weigh, this.disc, this.last].forEach((m) => m.dispose());
    this.quad.dispose();
  }
}

/** Shared by every baked surface: the shop as a mirror sees it, and how much of it shows. */
export const mirror = {
  uEnv: { value: null as THREE.CubeTexture | null },
  uEnvOn: { value: 0 },
  uProbe: { value: new THREE.Vector3(-0.2, 1.45, -4.2) },
  uLo: { value: new THREE.Vector3(-3.7, 0, -7.6) },
  uHi: { value: new THREE.Vector3(3.7, 3.05, -0.25) },
};

const HEAD = `
varying vec3 vAt; varying vec3 vNo; varying vec2 vShine;`;
const NOISE = `
float gh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`;

/** Light baked in Blender, with fine grain up close and live reflections on whatever is polished. */
export function bakedMaterial(map: THREE.Texture, kind: "in" | "street" | "puddle"): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: kind === "street" });
  m.customProgramCacheKey = () => `baked-${kind}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mirror);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec2 shine;${HEAD}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vNo = mat3(modelMatrix) * normal; vShine = shine;");
    let f = s.fragmentShader
      .replace("#include <common>", `#include <common>${HEAD}${NOISE}
uniform samplerCube uEnv; uniform float uEnvOn; uniform vec3 uProbe, uLo, uHi;`)
      .replace("#include <map_fragment>", `${kind === "puddle" ? "if (vAt.y > -0.004) discard;" : ""}
#include <map_fragment>
vec3 nn = normalize(vNo);
float pore;
{
  vec3 an = abs(nn);
  vec2 g = an.y > 0.6 ? vAt.xz : vec2(vAt.x + vAt.z, vAt.y);
  vec2 q = g * vec2(24.0, 520.0);
  float near = 1.0 - smoothstep(0.25, 0.9, max(fwidth(q.x), fwidth(q.y)));
  pore = near * (gn(q) * 0.65 + gn(q * vec2(2.3, 2.7)) * 0.35 - 0.5);
  diffuseColor.rgb *= 1.0 + 0.13 * pore;
}`);
    if (kind === "in") f = f.replace("#include <envmap_fragment>", `
if (uEnvOn > 0.0 && vShine.x > 0.02) {
  vec3 vv = normalize(vAt - cameraPosition), rr = reflect(vv, nn);
  vec3 far = max((uHi - vAt) / rr, (uLo - vAt) / rr);
  float go = min(min(far.x, far.y), far.z);
  vec3 dir = vAt + rr * go - uProbe;
  float rough = clamp(vShine.y + 0.06 + 0.35 * pore + 0.16 * (gn(vAt.xz * 7.0 + vAt.y * 5.0) - 0.5), 0.02, 1.0);
  float f0 = vShine.x * vShine.x * 0.62, fr = f0 + (max(1.0 - rough, f0) - f0) * pow(1.0 - clamp(-dot(vv, nn), 0.0, 1.0), 5.0);
  float open = 0.25 + 0.75 * smoothstep(0.0, 0.16, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
  outgoingLight += min(textureLod(uEnv, dir, rough * 7.0 * clamp(0.35 + go * 0.35, 0.0, 1.0)).rgb, vec3(5.0)) * fr * open * uEnvOn * diffuse;
}`);
    // a wet road holds on to what is near it and loses the rest
    if (kind === "puddle") f = f.replace("#include <opaque_fragment>", "outgoingLight *= mix(0.12, 1.0, smoothstep(-3.4, -0.1, vAt.y));\n#include <opaque_fragment>");
    if (kind === "street") f = f.replace("#include <opaque_fragment>", `#include <opaque_fragment>
// the walk and the road are wet: what stands on them shows through from below
if (nn.y > 0.8 && vAt.y < 0.03 && vAt.z > -0.02) {
  float wet = smoothstep(0.42, 0.62, gn(vAt.xz * vec2(0.55, 1.1) + 3.7) * 0.6 + gn(vAt.xz * vec2(1.7, 3.1)) * 0.3 + gn(vAt.xz * 9.0) * 0.1);
  vec3 vv = normalize(cameraPosition - vAt);
  float fr = pow(1.0 - clamp(vv.y, 0.0, 1.0), 3.2);
  gl_FragColor.rgb *= mix(1.0, 0.62, wet);
  gl_FragColor.a = 1.0 - clamp((0.16 + 0.74 * wet) * (0.25 + 0.95 * fr), 0.0, 0.9);
}`);
    s.fragmentShader = f;
  };
  return m;
}

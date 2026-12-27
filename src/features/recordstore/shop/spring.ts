export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A spring you can grab mid-flight: response is seconds to arrive, damping 1 never overshoots. */
export class Spring {
  v = 0;
  to: number;
  constructor(public x: number, private response = 0.4, private damping = 1) {
    this.to = x;
  }
  step(dt: number): number {
    const w = (Math.PI * 2) / this.response, n = Math.max(1, Math.ceil((dt * w) / 0.35)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-w * w * (this.x - this.to) - 2 * this.damping * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
  get still() {
    return Math.abs(this.x - this.to) < 0.0005 && Math.abs(this.v) < 0.002;
  }
}

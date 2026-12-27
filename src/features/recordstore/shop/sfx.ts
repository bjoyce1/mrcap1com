/**
 * Shop sounds, made on the spot with Web Audio so there is nothing to download.
 * They stay quiet until the visitor taps something, and the sound button mutes them.
 */
type Ctx = () => AudioContext;

export class Sfx {
  on = true;
  private unlocked = false;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  constructor(private ctx: Ctx) {}

  /** Call from a tap or a key press. */
  unlock() {
    if (this.unlocked) return;
    try {
      const c = this.ctx();
      if (c.state === "suspended") void c.resume();
      this.out = c.createGain();
      this.out.gain.value = 0.5;
      this.out.connect(c.destination);
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.unlocked = true;
    } catch {
      /* no audio here; the shop still works */
    }
  }

  private hiss(dur: number, freq: number, q: number, gain: number, at = 0, to = freq) {
    if (!this.on || !this.out || !this.noise) return;
    const c = this.ctx(), t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  private tone(freq: number, dur: number, gain: number, at = 0, type: OscillatorType = "sine", to = freq) {
    if (!this.on || !this.out) return;
    const c = this.ctx(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** one sleeve falling against the next */
  flip(hard = 0.5) {
    this.hiss(0.05, 1500 + Math.random() * 700, 0.8, 0.1 + hard * 0.12);
    this.tone(150 + Math.random() * 40, 0.06, 0.1 + hard * 0.1, 0.006, "sine", 80);
  }
  /** a sleeve pulled out, or the record leaving it */
  slide() {
    this.hiss(0.3, 900, 0.9, 0.12, 0, 3400);
  }
  turn() {
    this.hiss(0.18, 2200, 0.7, 0.07, 0, 900);
  }
  /** needle down: a thump, then a second of crackle */
  needle() {
    this.tone(70, 0.12, 0.42, 0, "sine", 42);
    this.hiss(0.05, 700, 0.6, 0.22);
    for (let i = 0; i < 16; i++) this.hiss(0.007, 2600 + Math.random() * 3200, 2, 0.05 + Math.random() * 0.12, 0.08 + Math.random() * 1.1);
  }
  lift() {
    this.hiss(0.05, 1200, 1, 0.12);
  }
  /** cassette door */
  clack() {
    this.hiss(0.03, 1900, 1.2, 0.35);
    this.tone(210, 0.05, 0.3, 0.004, "triangle", 110);
    this.hiss(0.03, 1200, 1.2, 0.3, 0.11);
  }
  /** jewel case hinge */
  snap() {
    this.hiss(0.018, 4200, 1.5, 0.3);
    this.hiss(0.03, 2400, 1.5, 0.16, 0.04);
  }
  button() {
    this.tone(320, 0.035, 0.16, 0, "square", 180);
  }
  /** bell on the shop door */
  bell() {
    this.hiss(0.05, 420, 1.2, 0.2, 0, 220); // the latch
    [2093, 2637, 3520].forEach((f, i) => this.tone(f, 0.9 - i * 0.15, 0.07 - i * 0.015, i * 0.045));
  }
  /** cash drawer */
  register() {
    this.tone(1976, 0.7, 0.13);
    this.tone(2637, 0.9, 0.1, 0.05);
    this.hiss(0.14, 500, 0.8, 0.22, 0.12, 260);
  }
}

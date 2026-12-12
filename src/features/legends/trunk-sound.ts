// Original Web Audio for the 713 trunk reveal: the car's approach, brake, latch, the 808 drop and a short
// intro bar. Presentation only. Everything is synthesized on the context it is given and leaves through one
// limited bus, so stacked hits never clip.
import { noise } from './trunk-beat';

export type BassHit = { delay: number; power: number };
const LEAD = .04, STEP = .105, ROOT = 49;
// One syncopated bar of sixteenths: [step, power, semitones from the root].
const INTRO: [number, number, number][] = [[0, 1.1, 0], [3, .8, 0], [6, .95, 3], [8, 1.1, 0], [11, .8, -2], [14, 1, 0]];
/** When the intro bar's bass notes land, in seconds after intro() is called. The speakers follow this list. */
export const introHits = (): BassHit[] => INTRO.map(([step, power]) => ({ delay: LEAD + step * STEP, power }));

export function trunkSound(ctx: BaseAudioContext) {
  const live = new Set<AudioScheduledSourceNode>(), fixed: AudioNode[] = [];
  const keep = <T extends AudioNode>(node: T) => { fixed.push(node); return node; };
  const bus = keep(ctx.createGain()), limit = keep(ctx.createDynamicsCompressor()), trim = keep(ctx.createGain());
  bus.gain.value = .8; trim.gain.value = .62;
  limit.threshold.value = -9; limit.knee.value = 3; limit.ratio.value = 16; limit.attack.value = .002; limit.release.value = .12;
  bus.connect(limit); limit.connect(trim); trim.connect(ctx.destination);
  const filter = (type: BiquadFilterType, freq: number, q = .7, to: AudioNode = bus) => {
    const f = keep(ctx.createBiquadFilter());
    f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(to);
    return f;
  };
  // The 808 runs through a soft clip, which adds the mid harmonics small speakers need.
  const drive = keep(ctx.createWaveShaper()), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(3.2 * (i / 511.5 - 1));
  drive.curve = curve;
  const sub = keep(ctx.createGain()); sub.gain.value = .5;
  drive.connect(filter('lowpass', 1400, .5, sub)); sub.connect(bus);
  const bed = keep(ctx.createGain()); bed.connect(bus);
  const rumble = filter('lowpass', 300, .6, bed), growl = filter('lowpass', 170, .7, bed);
  const tin = filter('highpass', 7400), clap = filter('bandpass', 1250, 1.1), trimRattle = filter('bandpass', 2700, 3.5);
  const squeal = filter('bandpass', 3000, 2);
  const clack = filter('bandpass', 2900, 1.8), motor = filter('bandpass', 520, 1.4);

  const shape = (points: [number, number][]) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, points[0][0]);
    points.forEach(([t, v], i) => { if (i) v > .001 && i === 1 ? g.gain.linearRampToValueAtTime(v, t) : g.gain.exponentialRampToValueAtTime(Math.max(.0001, v), t); });
    return g;
  };
  const env = (t: number, peak: number, sec: number, to: AudioNode, attack = .004) => {
    const g = shape([[t, 0], [t + attack, peak], [t + sec, 0]]); g.connect(to); return g;
  };
  const run = (source: AudioScheduledSourceNode, gain: GainNode, t: number, end: number, offset?: number) => {
    source.connect(gain); live.add(source);
    source.onended = () => { live.delete(source); source.disconnect(); gain.disconnect(); };
    if (offset === undefined) source.start(t); else (source as AudioBufferSourceNode).start(t, offset);
    source.stop(end);
  };
  const tone = (type: OscillatorType, from: number, to: number, glide: number, t: number) => {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    return o;
  };
  const hiss = (to: AudioNode, t: number, peak: number, sec: number, seed = 0, loop = false) => {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx); source.loop = loop;
    run(source, env(t, peak, sec, to, loop ? sec * .6 : .002), t, t + sec + .02, (seed * .0731) % .7);
  };

  /** A deep warm 808 with a knock on top and a short rattle from the trunk trim. */
  function thump(power = 1, delay = 0, hz = 46) {
    const t = ctx.currentTime + delay, p = Math.min(1.2, Math.max(.2, power));
    const body = shape([[t, 0], [t + .005, .95 * p], [t + .3, .4 * p], [t + .8, 0]]); body.connect(drive);
    run(tone('sine', hz * 3.2, hz, .07, t), body, t, t + .82);
    run(tone('triangle', hz * 2, hz * 2, 0, t), env(t, .32 * p, .45, drive), t, t + .47);
    run(tone('sine', hz * 3, hz * 3, 0, t), env(t, .14 * p, .3, drive), t, t + .32);
    run(tone('sine', 185, 58, .05, t), env(t, .42 * p, .13, bus, .002), t, t + .15);
    for (let k = 0; k < 6; k++) hiss(trimRattle, t + .035 + k * .023, .11 * p * (1 - k / 7), .013, k + 3);
  }
  return {
    ctx, out: bus as AudioNode, thump,
    /** Soft approach: tire and engine rumble that swells as the car rolls in. */
    roll(until = 2.06) {
      const t = ctx.currentTime, k = until / 2.06;
      bed.gain.cancelScheduledValues(t); bed.gain.setValueAtTime(1, t);
      hiss(rumble, t, .2, until + .44, 1, true);
      const g = shape([[t, 0], [t + 1.5 * k, .2], [t + until, .1], [t + until + .44, 0]]); g.connect(growl);
      run(tone('sawtooth', 39, 30, until, t), g, t, t + until + .46);
    },
    /** Brake: a short squeak and the body settling on its springs. */
    brake() {
      const t = ctx.currentTime;
      run(tone('sine', 1260, 1010, .24, t), env(t, .028, .26, bus, .03), t, t + .28);
      hiss(squeal, t, .03, .2, 5);
      run(tone('sine', 96, 54, .15, t + .05), env(t + .05, .2, .2, bus, .006), t + .05, t + .27);
    },
    /** Latch: a quick metal clack, a second spring letting go, then the powered lid motor for as long as the lid
     *  rises (`lift` seconds from clack to drop) and a soft knock as it meets its end stop, so the 808 lands in a
     *  short hush. */
    latch(lift = .75) {
      const t = ctx.currentTime;
      bed.gain.cancelScheduledValues(t); bed.gain.setTargetAtTime(0, t, .03);
      // Clack: a hard, bright strike of metal on metal.
      hiss(clack, t, .5, .022, 7);
      ([[1870, .11, .05], [3140, .08, .035], [4480, .04, .025]] as const).forEach(([f, v, sec]) => run(tone('square', f, f * .985, sec, t), env(t, v, sec, bus, .0008), t, t + sec + .01));
      run(tone('sine', 170, 82, .06, t), env(t, .3, .08, bus, .0015), t, t + .1);
      // Second spring: a smaller strike and a short falling twang.
      const s = t + .09;
      hiss(clack, s, .3, .016, 11);
      run(tone('triangle', 640, 410, .13, s), env(s, .11, .2, bus, .002), s, s + .22);
      run(tone('sine', 1285, 830, .13, s), env(s, .05, .15, bus, .002), s, s + .17);
      // Powered lift: a small motor winding up while the lid rises.
      const m = t + .17, e = t + Math.max(.64, lift - .1), whir = shape([[m, 0], [m + .05, .2], [e - .13, .16], [e, 0]]);
      whir.connect(motor);
      run(tone('sawtooth', 62, 138, e - m - .05, m), whir, m, e + .02);
      run(tone('sine', 310, 660, e - m - .05, m), env(m, .06, e - m - .03, bus, .05), m, e + .01);
      if (lift > .9) run(tone('sine', 150, 72, .04, e + .03), env(e + .03, .15, .06, bus, .002), e + .03, e + .1);
    },
    /** A flip sound for a tape. */
    tick() {
      const t = ctx.currentTime;
      run(tone('square', 810, 205, .05, t), env(t, .024, .08, bus, .003), t, t + .09);
    },
    /** One syncopated bar so the speakers pound before a tape is picked. */
    intro() {
      const t = ctx.currentTime + LEAD;
      INTRO.forEach(([step, power, semis]) => thump(power, LEAD + step * STEP, ROOT * 2 ** (semis / 12)));
      [2, 6, 10, 13, 14].forEach(step => hiss(tin, t + step * STEP + (step % 2 ? .02 : 0), step === 13 ? .04 : .07, .035, step));
      [4, 12].forEach(step => {
        const at = t + step * STEP;
        [0, .011, .023].forEach((d, k) => hiss(clap, at + d, .26, .016, step + k));
        hiss(clap, at + .034, .24, .17, step + 5);
      });
    },
    /** Silences whatever is still sounding and keeps the bus for the next sound. */
    cut() {
      live.forEach(source => { source.onended = null; try { source.stop(); } catch { /* not started yet */ } source.disconnect(); });
      live.clear();
    },
    stop() { this.cut(); fixed.forEach(node => node.disconnect()); },
  };
}

// Neighborhood beats for the 713 trunk scene: a warm 808, swung hats, noise snare and clap, and a different
// melody per tape. Presentation only. Everything is synthesized on the audio context it is given.
type Tape = {
  quarter: number; swing: number; root: number;
  kick: number[]; bass: Record<number, number>; snare: number[]; clap: number[];
  hats: Record<number, number>; open: number[];
  voice: 'bell' | 'lead' | 'stab'; octave: number; tune: Record<number, number>;
};
const every = (from: number, gap: number, level: number) => {
  const out: Record<number, number> = {};
  for (let i = from; i < 32; i += gap) out[i] = level;
  return out;
};
// Thirty-two sixteenth steps per loop, which is eight speaker bounces.
const TAPES: Tape[] = [
  { // South Park: slow roll, bell riff
    quarter: .4, swing: .22, root: 55,
    kick: [0, 6, 10, 16, 19, 22, 28], bass: { 0: 0, 6: 0, 10: 3, 16: 0, 19: -2, 22: 0, 28: 5 },
    snare: [8, 24], clap: [24],
    hats: { ...every(0, 2, .7), 13: .45, 15: .6, 29: .45, 31: .6 }, open: [20],
    voice: 'bell', octave: 8, tune: { 0: 12, 3: 10, 6: 7, 12: 3, 14: 5, 16: 7, 22: 10, 24: 7, 28: 3, 30: 0 },
  },
  { // Third Ward: laid back, gliding lead
    quarter: .43, swing: .3, root: 65.406,
    kick: [0, 3, 10, 13, 16, 18, 22, 27], bass: { 0: 0, 3: 0, 10: -4, 13: -4, 16: -5, 18: -5, 22: 0, 27: 3 },
    snare: [8, 24], clap: [8, 24],
    hats: { ...every(2, 4, .8), ...every(4, 8, .4), 7: .35, 23: .35 }, open: [14, 30],
    voice: 'lead', octave: 4, tune: { 0: 7, 4: 8, 8: 7, 12: 3, 16: 0, 20: 3, 22: 5, 24: 7, 28: 12 },
  },
  { // Fifth Ward: quicker bounce, chord stabs
    quarter: .375, swing: .12, root: 48.999,
    kick: [0, 4, 7, 12, 14, 16, 20, 23, 28, 30], bass: { 0: 0, 4: 0, 7: 1, 12: 0, 14: 0, 16: -2, 20: -2, 23: 0, 28: 1, 30: 0 },
    snare: [8, 24], clap: [8, 21, 24],
    hats: { ...every(0, 1, .4), ...every(0, 4, .8), ...every(2, 4, .6) }, open: [10, 26],
    voice: 'stab', octave: 4, tune: { 2: 0, 5: 0, 10: 1, 18: 0, 21: 0, 26: -2 },
  },
];
export const trunkBeatQuarter = (track: number) => (TAPES[track] ?? TAPES[0]).quarter;
const LEAD = .04;
/** When each bass note of the tape's loop lands, in seconds after playTrunkBeat is called, with its strength.
 *  The speakers are kicked from this same list, so they move only on real bass hits. */
export function trunkBeatHits(track: number) {
  const tape = TAPES[track] ?? TAPES[0], step = tape.quarter / 4, kicks = new Set(tape.kick);
  const steps = [...new Set([...tape.kick, ...Object.keys(tape.bass).map(Number)])].sort((x, y) => x - y);
  return steps.map(i => ({ delay: LEAD + i * step + (i % 2 ? tape.swing * step : 0), power: kicks.has(i) && i in tape.bass ? 1.1 : .85 }));
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
export function noise(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 713;
    for (let i = 0; i < data.length; i++) { seed = seed * 16807 % 2147483647; data[i] = seed / 1073741823.5 - 1; }
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** Schedules one loop of the tape's beat. Returns its length and a stop that silences and disconnects it. */
export function playTrunkBeat(ctx: BaseAudioContext, track: number, out: AudioNode = ctx.destination) {
  const tape = TAPES[track] ?? TAPES[0], step = tape.quarter / 4, t0 = ctx.currentTime + LEAD;
  const at = (i: number) => t0 + i * step + (i % 2 ? tape.swing * step : 0);
  const hz = (base: number, semis: number) => base * 2 ** (semis / 12);
  const live = new Set<AudioScheduledSourceNode>(), nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(node: T) => { nodes.push(node); return node; };
  // Gentle peaks: a quiet master into a soft limiter.
  const master = keep(ctx.createGain()), limit = keep(ctx.createDynamicsCompressor());
  master.gain.value = .5;
  limit.threshold.value = -14; limit.ratio.value = 6; limit.attack.value = .003; limit.release.value = .15;
  master.connect(limit); limit.connect(out);
  const filter = (type: BiquadFilterType, freq: number, q = .7, to: AudioNode = master) => {
    const f = keep(ctx.createBiquadFilter());
    f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(to);
    return f;
  };
  const env = (t: number, peak: number, sec: number, to: AudioNode, attack = .004) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + sec);
    g.connect(to);
    return g;
  };
  const run = (source: AudioScheduledSourceNode, to: AudioNode, t: number, end: number, offset?: number) => {
    source.connect(to); live.add(source);
    source.onended = () => { live.delete(source); source.disconnect(); to.disconnect(); };
    if (offset === undefined) source.start(t); else (source as AudioBufferSourceNode).start(t, offset);
    source.stop(end);
  };
  const tone = (type: OscillatorType, from: number, to: number, glide: number, t: number) => {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    return o;
  };
  const hit = (to: AudioNode, t: number, peak: number, sec: number, i: number) => {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx);
    run(source, env(t, peak, sec, to, .002), t, t + sec + .02, (i * .0731) % .7);
  };

  // 808: a sine with a pitch drop, driven through a soft clip so the note is heard on small speakers too.
  const drive = keep(ctx.createWaveShaper()), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(4 * (i / 511.5 - 1));
  drive.curve = curve;
  const sub = keep(ctx.createGain()); sub.gain.value = .4;
  drive.connect(filter('lowpass', 1500, .5, sub)); sub.connect(master);
  const bassSteps = Object.keys(tape.bass).map(Number).sort((a, b) => a - b);
  bassSteps.forEach((s, n) => {
    const t = at(s), f = hz(tape.root, tape.bass[s]);
    const len = Math.min(n + 1 < bassSteps.length ? at(bassSteps[n + 1]) - t : .9, .9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.85, t + .006);
    g.gain.exponentialRampToValueAtTime(.4, t + len * .7); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    g.connect(drive);
    run(tone('sine', f * 2.3, f, .05, t), g, t, t + len + .02);
    run(tone('triangle', f * 2, f * 2, 0, t), env(t, .3, len * .8, drive), t, t + len);
  });
  // Kick: syncopated thump on top of the 808.
  tape.kick.forEach(s => { const t = at(s); run(tone('sine', 170, 46, .09, t), env(t, .7, .24, master, .003), t, t + .26); });
  // Snare and clap from filtered noise.
  const snap = filter('bandpass', 1900, .6), body = filter('highpass', 120), clap = filter('bandpass', 1250, 1.1);
  tape.snare.forEach(s => {
    const t = at(s);
    hit(snap, t, .5, .2, s);
    run(tone('triangle', 215, 150, .07, t), env(t, .22, .12, body, .002), t, t + .14);
  });
  tape.clap.forEach(s => {
    const t = at(s);
    [0, .011, .023].forEach((d, k) => hit(clap, t + d, .34, .016, s + k));
    hit(clap, t + .034, .32, .19, s + 5);
  });
  // Hats: closed, swung, with a few open ones.
  const tin = filter('highpass', 7600);
  Object.entries(tape.hats).forEach(([s, level]) => hit(tin, at(+s), .1 * level, .036, +s));
  tape.open.forEach(s => hit(tin, at(s), .075, .17, s + 9));
  // Melody: a different instrument and line per tape.
  const base = tape.root * tape.octave, tuneSteps = Object.keys(tape.tune).map(Number).sort((a, b) => a - b);
  const warm = tape.voice === 'bell' ? master : filter('lowpass', tape.voice === 'lead' ? 1500 : 2100, tape.voice === 'lead' ? 3 : .8);
  let last = hz(base, tape.tune[tuneSteps[0]]);
  tuneSteps.forEach((s, n) => {
    const t = at(s), f = hz(base, tape.tune[s]);
    const gap = (n + 1 < tuneSteps.length ? at(tuneSteps[n + 1]) : at(32)) - t;
    if (tape.voice === 'bell') {
      run(tone('sine', f, f, 0, t), env(t, .15, .55, warm, .003), t, t + .57);
      run(tone('sine', f * 2.01, f * 2.01, 0, t), env(t, .05, .3, warm, .002), t, t + .32);
      run(tone('triangle', f / 2, f / 2, 0, t), env(t, .06, .4, warm), t, t + .42);
    } else if (tape.voice === 'lead') {
      const len = Math.min(gap * 1.05, .75);
      run(tone('sawtooth', last, f, .07, t), env(t, .085, len, warm, .02), t, t + len + .02);
      run(tone('square', f / 2, f / 2, 0, t), env(t, .03, len, warm, .02), t, t + len + .02);
    } else {
      [0, 3, 7, 12].forEach((add, k) => {
        const note = hz(f, add);
        run(tone(k % 2 ? 'sawtooth' : 'triangle', note, note, 0, t), env(t, k % 2 ? .035 : .07, .24, warm, .006), t, t + .26);
      });
    }
    last = f;
  });
  let stopped = false;
  return {
    seconds: 32 * step,
    stop() {
      if (stopped) return; stopped = true;
      live.forEach(source => { source.onended = null; try { source.stop(); } catch { /* not started yet */ } source.disconnect(); });
      live.clear();
      nodes.forEach(node => node.disconnect());
    },
  };
}

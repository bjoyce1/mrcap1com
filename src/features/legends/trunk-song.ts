// The 713 trunk plays one real recording: the site's existing 30 second preview excerpt of
// "Today Was a Great Day • Slowed & Chopped", exactly as recorded and at normal speed. The full master
// is never loaded. Presentation only: the speakers follow the kicks and bass notes found in the excerpt.
import clip from '@/assets/greatday/audio/twagd-slowed-chopped-preview.mp3';
import type { BassHit } from './trunk-sound';

export const SONG_TITLE = 'Today Was a Great Day · Slowed & Chopped';
/** The preview boundary: never more than this much of the excerpt is played. */
export const SONG_SECONDS = 30;
const LEAD = .04, LEVEL = .62, FADE = .28;
export type TrunkSong = { buffer: AudioBuffer; hits: BassHit[]; seconds: number };

/** Kick and bass-note onsets in a recording: where the low end (below about 110 Hz) jumps well above its
 *  recent level. Returns when each lands and how hard, for the speaker cones and the meter. */
export function bassHits(channels: readonly Float32Array[], rate: number, limit = SONG_SECONDS): BassHit[] {
  const hop = Math.max(1, Math.round(rate * .008)), total = Math.min(channels[0]?.length ?? 0, Math.floor(limit * rate));
  const frames = Math.floor(total / hop), energy = new Float64Array(frames), level = new Float32Array(frames);
  const k = 1 - Math.exp(-2 * Math.PI * 110 / rate);
  let a = 0, b = 0, top = 0;
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * hop, end = i + hop; i < end; i++) {
      let x = 0;
      for (const c of channels) x += c[i];
      a += k * (x / channels.length - a); b += k * (a - b); sum += b * b;
    }
    energy[f] = sum / hop;
    // Averaged over four frames (about 32 ms), longer than one cycle of the lowest notes.
    let wide = 0; const from = Math.max(0, f - 3);
    for (let i = from; i <= f; i++) wide += energy[i];
    level[f] = Math.sqrt(wide / (f - from + 1)); if (level[f] > top) top = level[f];
  }
  if (top < 1e-4) return [];
  const hits: BassHit[] = [], look = 5, gap = Math.round(.18 * rate / hop), back = Math.round(.4 * rate / hop);
  let last = -gap, mean = 0;
  for (let f = look; f < frames - 1; f++) {
    // The running average looks back about 0.4 seconds and stops short of the frames being judged.
    mean += (level[f - look] - mean) / Math.min(f - look + 1, back);
    if (f - last < gap || level[f] - level[f - look] < .1 * top || level[f] < 1.25 * mean + .04 * top || level[f + 1] > level[f] * 1.05) continue;
    hits.push({ delay: Math.max(0, (f - 3) * hop / rate), power: Math.min(1.15, .6 + .6 * level[f] / top) });
    last = f;
  }
  return hits;
}

let cached: Promise<TrunkSong> | undefined;
/** Fetches and decodes the excerpt once. It needs no playing audio context, so it can run while the reels spin. */
export function loadTrunkSong(): Promise<TrunkSong> {
  return cached ??= (async () => {
    const Offline = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    const res = await fetch(clip);
    if (!res.ok) throw new Error('713 trunk song: ' + res.status);
    const bytes = await res.arrayBuffer(), ctx = new Offline(2, 2, 44100);
    const buffer = await new Promise<AudioBuffer>((ok, fail) => { const p = ctx.decodeAudioData(bytes, ok, fail); if (p) p.catch(fail); });
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    return { buffer, hits: bassHits(channels, buffer.sampleRate), seconds: Math.min(buffer.duration, SONG_SECONDS) };
  })().catch(error => { cached = undefined; throw error; });
}

let playing: (() => void) | null = null;
/** Starts the excerpt from its beginning at rate 1. Any earlier play, including one still fading from a scene
 *  that just closed, is cut first. `lead` is how long after this call the first sample sounds. */
export function playTrunkSong(ctx: AudioContext, song: TrunkSong, onEnd: () => void) {
  playing?.();
  const source = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime + LEAD;
  let over = false;
  source.buffer = song.buffer; gain.gain.value = LEVEL;
  source.connect(gain); gain.connect(ctx.destination);
  const kill = () => {
    if (over) return; over = true;
    if (playing === kill) playing = null;
    source.onended = null;
    try { source.stop(); } catch { /* already stopped */ }
    source.disconnect(); gain.disconnect();
  };
  source.onended = () => { const natural = !over; kill(); if (natural) onEnd(); };
  source.start(t, 0, song.seconds);
  playing = kill;
  let fading = false;
  return {
    lead: LEAD,
    /** Fades out quickly and stops; never calls onEnd. */
    stop() {
      if (over || fading) return; fading = true;
      source.onended = kill;
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + FADE); source.stop(now + FADE + .02);
      } catch { kill(); }
      if (ctx.state !== 'running') kill();
    },
  };
}

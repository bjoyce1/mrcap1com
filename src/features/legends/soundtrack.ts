// Win soundtrack: reward-specific songs from "The Ties That Bind Us".
// Audio is presentation only; it never changes XP, outcomes, or prize eligibility.
import { isArtist, type HitWin } from './hits';

const BASE = "https://qisamkiggoibjkkdtkxq.supabase.co/storage/v1/object/public/audio/The-Ties-That-Bind-Us/";

export interface WinSong { title: string; file: string; url?: string; }
const song = (title: string, file: string): WinSong => ({ title, file });

/** Only owner-supplied songs belong here. Pools allow more songs per artist later. */
export const ARTIST_SONGS: Readonly<Record<string, readonly WinSong[]>> = {
  'mr-cap': [{ title: 'Cap International', file: 'cap-international.mp3', url: 'https://qisamkiggoibjkkdtkxq.supabase.co/storage/v1/object/public/audio/legends%2Fmr-cap%2Fcap-international.mp3' }],
};

/** Prefer a named artist hit over a mixed group. Ties use XP, then original win order. */
export function winningArtist(wins: readonly HitWin[], board: readonly (readonly string[])[]): string | null {
  const priority: Record<string, number> = { sweep: 0, vertical: 1, line: 2, unity: 3, supreme: 4 };
  const ordered = wins.map((win, index) => ({ win, index }))
    .filter(({ win }) => priority[win.type] !== undefined)
    .sort((a, b) => priority[a.win.type] - priority[b.win.type] || b.win.xp - a.win.xp || a.index - b.index);
  for (const { win } of ordered) {
    if (win.symbol) {
      if (isArtist(win.symbol)) return win.symbol;
      continue;
    }
    if (win.type !== 'unity' && win.type !== 'supreme') continue;
    const cells = win.cells.map(key => key.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [col, row] = cells[0] ?? [];
    const leader = board[col]?.[row];
    if (leader && isArtist(leader)) return leader;
  }
  return null;
}

/** Disjoint song pools keyed only to total credited XP, not achievement flags. */
export const WIN_SONGS = {
  line: [
    song("Lips N Hips", "13.%20LIPS%20N%20HIPS%20(M).mp3"),
    song("So Thankful", "08.%20SO%20THANKFUL%20(M).mp3"),
    song("Letter to Me", "16.%20LETTER%20TO%20ME%20(M).mp3"),
    song("Something You're Not", "15.%20SOMETHING%20YOUR%20NOT%20(M).mp3"),
  ],
  supreme: [
    song("Eternal Legacy", "11.%20ETERNAL%20LEGACY%20(M).mp3"),
    song("Respect", "03.%20RESPECT%20(M).mp3"),
    song("A.C. Chill", "18.%20A.C%20CHILL%20(M).mp3"),
  ],
  major: [song("Come Get It If You Want It", "04.%20COME%20GET%20IF%20YOU%20WANT%20IT%20(M).mp3")],
  unity: [song("The Coalition", "19.%20THE%20COALITION%20(M).mp3")],
  big: [
    song("Bet'n On Me", "06.%20BET%20ON%20ME%20(M).mp3"),
    song("Nobody Comes Close", "17.%20NOBODY%20COMES%20CLOSE%20(M).mp3"),
  ],
  mega: [
    song("New Better Do Better", "09.%20NEW%20BETTER%20DO%20BETTER%20(M).mp3"),
    song("If I Say So", "14.%20IF%20I%20SAY%20SO%20(M).mp3"),
  ],
  legendary: [song("Ties That Bind Us", "02.%20TIES%20THAT%20BIND%20US%20(M).mp3")],
} as const;

export interface WinKind {
  supreme: boolean;
  unity: boolean;
  sweep: boolean;
  major: boolean;
  bonus: boolean;
  xp: number;
  artist?: string | null;
}

export function winSongTier(xp: number): keyof typeof WIN_SONGS | null {
  if (!Number.isFinite(xp) || xp <= 0) return null;
  if (xp >= 10000) return 'legendary';
  if (xp >= 2000) return 'mega';
  if (xp >= 1000) return 'big';
  if (xp >= 750) return 'unity';
  if (xp >= 500) return 'major';
  if (xp >= 250) return 'supreme';
  return 'line';
}

/** One song for the spin's total XP, with a caller-owned per-tier rotation. */
export function pickWinSong(k: WinKind, rotationIndex = 0): WinSong | null {
  if (!winSongTier(k.xp)) return null;
  const index = Number.isFinite(rotationIndex) ? Math.abs(Math.trunc(rotationIndex)) : 0;
  const artistPool = k.artist ? ARTIST_SONGS[k.artist] : undefined;
  if (artistPool?.length) return artistPool[index % artistPool.length];
  const tier = winSongTier(k.xp);
  if (!tier) return null;
  const pool = WIN_SONGS[tier];
  return pool[index % pool.length];
}

export const songUrl = (s: WinSong) => s.url ?? BASE + s.file;

/** Cue into tracks instead of always playing their intros. */
export const WIN_CUE_SECONDS = 15;

/** One audio element: later wins replace previous tracks; a new spin fades out music. */
export class WinSoundtrack {
  private el: HTMLAudioElement | null = null;
  private fade = 0;
  private rotations: Record<string, number> = {};
  private currentUrl: string | null = null;
  /** The instance whose song is audible, so the game and a preview never play over each other. */
  private static live: WinSoundtrack | null = null;
  /** onTrack reports the element and song name each time a song starts. It observes only; playback is unchanged. */
  constructor(private random: () => number = Math.random, private onTrack?: (el: HTMLMediaElement, title: string) => void) {}

  play(k: WinKind, enabled: boolean): WinSong | null {
    if (!winSongTier(k.xp)) return null;
    const artistPool = k.artist ? ARTIST_SONGS[k.artist] : undefined;
    const tier = artistPool?.length ? `artist:${k.artist}` : winSongTier(k.xp);
    if (!tier) return null;
    const pool = artistPool?.length ? artistPool : WIN_SONGS[winSongTier(k.xp) ?? 'line'];
    // Each visit starts each pool at a random song, then rotates independently.
    const index = this.rotations[tier] ?? Math.floor(this.random() * pool.length);
    const s = pickWinSong(k, index);
    if (!s) return null;
    this.rotations[tier] = index + 1;
    if (!enabled) return s;
    // Inspecting the same artist's line should not repeatedly restart the same song.
    if (this.el && !this.el.paused && this.currentUrl === songUrl(s) && !this.fade) return s;
    this.stopNow();
    if (WinSoundtrack.live !== this) { WinSoundtrack.live?.stopNow(); WinSoundtrack.live = this; }
    const el = new Audio(songUrl(s));
    el.volume = 0.7;
    el.addEventListener("loadedmetadata", () => {
      if (this.el === el && Number.isFinite(el.duration)) el.currentTime = Math.min(WIN_CUE_SECONDS, Math.max(0, el.duration - 1));
    }, { once: true });
    this.el = el;
    this.currentUrl = songUrl(s);
    try { this.onTrack?.(el, s.title); } catch { /* a listener never interrupts the music */ }
    void el.play().catch(() => { /* blocked by user gesture policy or offline */ });
    return s;
  }
  /** True while a win song is playing and not on its way out. */
  isPlaying() { return !!this.el && !this.el.paused && !this.fade; }
  fadeOut(ms = 600) {
    const el = this.el; if (!el) return;
    clearInterval(this.fade);
    const step = el.volume / Math.max(1, ms / 50);
    this.fade = window.setInterval(() => {
      if (el.volume <= step) { clearInterval(this.fade); this.fade = 0; el.pause(); if (this.el === el) { this.el = null; this.currentUrl = null; } }
      else el.volume -= step;
    }, 50);
  }
  /** Turns the current song down while another scene has the floor, then back up. A fading song is left alone. */
  duck(on: boolean) { if (this.el && !this.fade) this.el.volume = on ? 0.18 : 0.7; }
  stopNow() { clearInterval(this.fade); this.fade = 0; if (this.el) { this.el.pause(); this.el = null; } this.currentUrl = null; }
}

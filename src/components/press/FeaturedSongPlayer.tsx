import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { FEATURED_SONG } from "@/content/pressKit";
import "@/components/home/release-vinyl.css";

const clock = (s: number) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const BARS = [0.55, 0.9, 0.4, 1, 0.65, 0.8, 0.35, 0.95, 0.5, 0.75, 0.45, 0.85];

/** Artwork-led player for the featured song. Plain audio element, no AudioContext. */
const FeaturedSongPlayer = ({ showCredits = false }: { showCredits?: boolean }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (audio.current) audio.current.muted = muted;
  }, [muted]);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  };

  return (
    <div className="relative isolate overflow-hidden bg-card/60 shadow-[0_4px_24px_hsl(0_0%_0%/0.3)]">
      <img src={FEATURED_SONG.cover} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-40 blur-3xl" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background/85 via-background/60 to-background/30" />

      <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:items-center sm:p-6">
        <Button
          variant="ghost"
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${FEATURED_SONG.title}` : `Play ${FEATURED_SONG.title}`}
          className="group relative block h-auto aspect-square w-full p-0 hover:bg-transparent"
        >
          <span className={`release-record release-record--player block ${playing ? "is-playing" : ""}`}>
          <span className="release-record__grooves" aria-hidden="true" />
          <img
            src={FEATURED_SONG.cover}
            alt={`${FEATURED_SONG.title} cover art: Mr. CAP in a white jacket beside a private jet, with London, Paris, Dubai, New York and Hong Kong skylines`}
            width={1000}
            height={1000}
            className="release-record__cover"
          />
          <span className="release-record__spindle" aria-hidden="true" />
          </span>
          <span className={`absolute inset-0 flex items-center justify-center bg-background/40 transition-opacity ${playing ? "opacity-0 group-hover:opacity-100" : "opacity-100"}`}>
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[hsl(var(--accent-gold))] text-background shadow-[0_0_40px_hsl(var(--accent-gold)/0.55)] transition-transform group-hover:scale-110">
              {playing ? <Pause className="h-7 w-7" /> : <Play className="ml-1 h-7 w-7" />}
            </span>
          </span>
        </Button>

        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.32em] text-[hsl(var(--accent-gold))]">{playing ? "Now playing" : "Featured song"}</span>
            <span aria-hidden className="flex h-4 items-end gap-[3px]">
              {BARS.slice(0, 5).map((h, i) => (
                <span
                  key={i}
                  className="featured-eq-bar w-[3px] bg-[hsl(var(--accent-gold))]"
                  style={{ height: `${h * 100}%`, animationDelay: `${i * 0.12}s`, animationPlayState: playing ? "running" : "paused" }}
                />
              ))}
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold leading-tight text-foreground md:text-3xl">{FEATURED_SONG.title}</div>
          <div className="mt-1 text-sm text-muted-foreground">{FEATURED_SONG.artist}</div>
          {showCredits && (
            <div className="mt-1 font-mono text-xs text-muted-foreground/70">{FEATURED_SONG.year} · {FEATURED_SONG.label}</div>
          )}

          <div className="mt-5">
            <Slider
              aria-label="Seek"
              value={[time]}
              max={duration || 1}
              step={1}
              disabled={!duration}
              onValueChange={([v]) => {
                setTime(v);
                if (audio.current) audio.current.currentTime = v;
              }}
              className="[&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_[role=slider]]:border-0 [&_[role=slider]]:bg-[hsl(var(--accent-gold))] [&_[role=slider]]:shadow-[0_0_12px_hsl(var(--accent-gold)/0.6)] [&>span:first-child]:h-1.5 [&>span:first-child]:bg-foreground/15 [&>span:first-child>span]:bg-[hsl(var(--accent-gold))]"
            />
            <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-muted-foreground">
              <span>{clock(time)}</span>
              <span>{clock(duration)}</span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button
              variant="ghost"
              type="button"
              onClick={toggle}
              className="inline-flex items-center gap-2 bg-[hsl(var(--accent-gold))] px-5 py-2.5 text-sm font-semibold text-background transition-transform hover:scale-[1.03]"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {playing ? "Pause" : "Play song"}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
              aria-label={muted ? "Turn sound on" : "Mute"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground/10 text-foreground transition-colors hover:bg-foreground/20"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
            <a
              href={FEATURED_SONG.coverDownload}
              download="cap-international-cover-art.jpg"
              className="inline-flex items-center gap-1.5 text-sm text-[hsl(var(--accent-gold))] transition-colors hover:text-foreground"
            >
              <Download className="h-4 w-4" />Download cover art
            </a>
          </div>
        </div>
      </div>

      <audio
        ref={audio}
        preload="metadata"
        src={FEATURED_SONG.url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
      />
    </div>
  );
};

export default FeaturedSongPlayer;

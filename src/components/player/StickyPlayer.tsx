import { useEffect, useRef, useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, X, ChevronUp, ChevronDown, ListMusic, Share2, ShoppingCart, Shuffle, Repeat, Repeat1 } from "lucide-react";
import { reportQualifiedStream } from "@/lib/streamTracking";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { coverThumb } from "@/components/music/catalog";
import { usePlayerStore } from "@/stores/playerStore";
import { useAudioAnalyzerStore } from "@/stores/audioAnalyzerStore";
import { usePurchasesStore } from "@/stores/purchasesStore";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/components/GoogleAnalytics";
import QueueDrawer from "./QueueDrawer";
import { shareMusic } from "@/lib/shareTrack";
import BuyButton from "@/components/music/BuyButton";
import { catalogOffer, isFreeDownloadSlug } from "@/features/free-download/release";
import { EarlyAccessNudge, earlyAccessSettled } from "@/components/music/EarlyAccess";

const PREVIEW_SECONDS = 30;
/** How far the record shop's tape deck pulls a song down, pitch and all. */
const SLOWED_RATE = 0.82;
const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID;
const PREVIEW_BASE = `https://${PROJECT_ID}.supabase.co/functions/v1/audio-preview`;

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const StickyPlayer = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const qualifiedRef = useRef<Record<string, boolean>>({});
  const {
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    isPlayerVisible,
    isMinimized,
    togglePlay,
    nextTrack,
    prevTrack,
    isShuffled,
    repeatMode,
    toggleShuffle,
    cycleRepeat,
    setCurrentTime,
    setDuration,
    setVolume,
    setIsMinimized,
    closePlayer,
    isQueueOpen,
    toggleQueue,
    slowed,
    setSlowed,
  } = usePlayerStore();

  // Ownership check + preview gating
  const ownsTrack = usePurchasesStore((s) => s.ownsTrack);
  const isOwned = currentTrack ? ownsTrack(currentTrack.id, currentTrack.album_id) : false;
  // A single given away by email plays in full for everyone, straight from its own audio.
  const isPreview = !!currentTrack && !isOwned && !currentTrack.free && !catalogOffer(currentTrack);
  const [previewBlocked, setPreviewBlocked] = useState(false);
  // early access prompt: once per visit, after a song or a preview plays through
  const [nudge, setNudge] = useState(false);
  const nudgedRef = useRef(false);
  const maybeNudge = useCallback((trigger: string) => {
    if (nudgedRef.current || earlyAccessSettled()) return;
    nudgedRef.current = true;
    setNudge(true);
    trackEvent("early_access_prompt", { trigger });
  }, []);

  // Sync audio element with store
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    setPreviewBlocked(false);

    // Clear previous audio when track has no audio_url
    if (!currentTrack.audio_url) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    // Owners get the full track, and so does everyone on a free one; the rest get the preview endpoint.
    audio.src = isPreview
      ? `${PREVIEW_BASE}?track_id=${encodeURIComponent(currentTrack.id)}`
      : currentTrack.audio_url;
    audio.volume = volume;
    if (isPlaying) {
      audio.play().catch(() => {});
    }

    // GA4 event
    trackEvent("track_play", {
      track_id: currentTrack.id,
      album_id: currentTrack.album_id,
      page_path: window.location.pathname,
      source: "player",
      preview: isPreview,
    });
  }, [currentTrack?.id, isOwned]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
      if (currentTrack) {
        trackEvent("track_pause", {
          track_id: currentTrack.id,
          page_path: window.location.pathname,
        });
      }
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Slowed: a new src falls back to defaultPlaybackRate, so both are set
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.preservesPitch = !slowed;
    audio.defaultPlaybackRate = audio.playbackRate = slowed ? SLOWED_RATE : 1;
  }, [slowed, currentTrack?.id, isOwned]);

  // Wire audio analyzer — only once since the audio element never changes
  const { connect, startLoop, stopLoop } = useAudioAnalyzerStore();
  useEffect(() => {
    if (!audioRef.current) return;
    connect(audioRef.current);
  }, []);

  useEffect(() => {
    if (isPlaying) {
      // Resume AudioContext if suspended (browser autoplay policy)
      const ctx = useAudioAnalyzerStore.getState()._ctx;
      if (ctx?.state === "suspended") ctx.resume();
      startLoop();
    } else {
      stopLoop();
    }
  }, [isPlaying, startLoop, stopLoop]);

  // ── Media Session API: lock screen + headphone/car controls ──
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.featured_artists
        ? `${currentTrack.artist} ft. ${currentTrack.featured_artists}`
        : currentTrack.artist,
      artwork: currentTrack.cover_art_url
        ? [
            { src: coverThumb(currentTrack.cover_art_url), sizes: '96x96' },
            { src: coverThumb(currentTrack.cover_art_url), sizes: '256x256' },
            { src: coverThumb(currentTrack.cover_art_url), sizes: '512x512' },
          ]
        : [],
    });
  }, [currentTrack?.id]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => usePlayerStore.getState().resume());
    ms.setActionHandler('pause', () => usePlayerStore.getState().pause());
    ms.setActionHandler('previoustrack', () => usePlayerStore.getState().prevTrack());
    ms.setActionHandler('nexttrack', () => usePlayerStore.getState().nextTrack());
    try {
      ms.setActionHandler('seekto', (details) => {
        const audio = audioRef.current;
        if (!audio || details.seekTime == null) return;
        const target = isPreview ? Math.min(details.seekTime, PREVIEW_SECONDS) : details.seekTime;
        audio.currentTime = target;
        usePlayerStore.getState().setCurrentTime(target);
      });
    } catch {
      // seekto unsupported in some browsers
    }
    return () => {
      (['play', 'pause', 'previoustrack', 'nexttrack', 'seekto'] as MediaSessionAction[]).forEach((action) => {
        try { ms.setActionHandler(action, null); } catch { /* ignore */ }
      });
    };
  }, [isPreview]);

  // Qualified stream: fire once per track when 30s reached
  useEffect(() => {
    if (!currentTrack || currentTrack.free) return; // free songs have no catalog row to count against
    const key = currentTrack.id;
    if (!qualifiedRef.current[key] && currentTime >= 30) {
      qualifiedRef.current[key] = true;
      reportQualifiedStream({
        trackId: currentTrack.id,
        secondsListened: Math.floor(currentTime),
        pagePath: window.location.pathname,
      }).catch(() => {});
    }
  }, [currentTrack?.id, currentTime]);

  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // Hard pause at 30s for preview mode
    if (isPreview && audio.currentTime >= PREVIEW_SECONDS) {
      audio.pause();
      audio.currentTime = PREVIEW_SECONDS;
      setCurrentTime(PREVIEW_SECONDS);
      setPreviewBlocked(true);
      usePlayerStore.setState({ isPlaying: false });
      maybeNudge("preview_end");
      return;
    }
    setCurrentTime(audio.currentTime);
  }, [setCurrentTime, isPreview, maybeNudge]);

  const syncedRef = useRef<Record<string, boolean>>({});

  const handleLoadedMetadata = useCallback(() => {
    if (!audioRef.current) return;
    const realDuration = audioRef.current.duration;
    setDuration(realDuration);

    // If stored duration is 0, persist the real duration (only when owner is streaming
    // the full file — preview clips are short and would corrupt stored durations).
    const track = usePlayerStore.getState().currentTrack;
    if (!isPreview && track && !track.free && track.duration === 0 && realDuration > 0 && !syncedRef.current[track.id]) {
      syncedRef.current[track.id] = true;
      supabase.functions.invoke("sync-track-duration", {
        body: { trackId: track.id, duration: realDuration },
      }).catch(() => {});
    }
  }, [setDuration, isPreview]);

  const handleEnded = useCallback(() => {
    if (currentTrack) {
      trackEvent("track_complete", { track_id: currentTrack.id });
      maybeNudge("track_complete");
    }
    const { repeatMode: mode, queue: q, queueIndex: qi } = usePlayerStore.getState();
    if (mode === 'one') {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      }
      return;
    }
    if (qi < q.length - 1 || mode === 'all') {
      nextTrack();
    } else {
      usePlayerStore.setState({ isPlaying: false });
    }
  }, [currentTrack, nextTrack, maybeNudge]);

  const handleSeek = (value: number[]) => {
    if (audioRef.current) {
      // Block scrubbing past the preview cap
      const target = isPreview ? Math.min(value[0], PREVIEW_SECONDS) : value[0];
      audioRef.current.currentTime = target;
      setCurrentTime(target);
    }
  };

  if (!isPlayerVisible || !currentTrack) return null;

  const slowedChip = slowed && (
    <button
      type="button"
      onClick={() => setSlowed(false)}
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-cap-gold px-2.5 text-xs font-bold text-black"
      aria-label="Slowed is on. Play at normal speed"
    >
      Slowed <X className="h-3 w-3" aria-hidden />
    </button>
  );

  const hasNext = queueIndex < queue.length - 1 || (repeatMode === 'all' && queue.length > 1);
  const hasPrev = queueIndex > 0;
  const noAudio = !currentTrack.audio_url;
  const progressMax = isPreview ? PREVIEW_SECONDS : (duration || 100);
  const progress = progressMax > 0 ? (Math.min(currentTime, progressMax) / progressMax) * 100 : 0;

  return (
    <>
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        preload="metadata"
      />
      <div
        className={cn(
          "fixed left-0 right-0 z-[70] bg-card/95 backdrop-blur-xl border-t border-border/50 transition-all duration-300",
          "bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-0",
          isMinimized ? "h-16" : "h-auto"
        )}
      >
        {nudge && <EarlyAccessNudge source={`player:${currentTrack.slug || currentTrack.id}`} onClose={() => setNudge(false)} />}

        {/* Progress bar - thin line at top */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-secondary">
          <div
            className={cn("h-full transition-all duration-200", isPreview ? "bg-cap-gold" : "bg-candy")}
            style={{ width: `${progress}%` }}
          />
        </div>

        {isPreview && !isMinimized && (
          <div className="px-4 md:px-6 py-2 flex flex-wrap items-center justify-between gap-2 bg-cap-gold/10 border-b border-cap-gold/20">
            <p className="text-xs text-foreground">
              <span className="font-semibold text-cap-gold">30-second preview.</span>{" "}
              {isFreeDownloadSlug(currentTrack.slug)
                ? "Get the full song as a free MP3 by email."
                : previewBlocked ? "Buy to keep listening." : "Buy to unlock the full track + download."}
            </p>
            <BuyButton
              itemType="track"
              itemId={currentTrack.id}
              title={currentTrack.title}
              priceCents={(currentTrack as any).price_cents ?? 99}
              albumId={currentTrack.album_id}
              slug={currentTrack.slug}
              size="sm"
            />
          </div>
        )}

        {isMinimized ? (
          /* Minimized View */
          <div className="flex items-center h-16 px-4 gap-3">
            <img
              src={coverThumb(currentTrack.cover_art_url)}
              alt={currentTrack.title}
              className="w-10 h-10 rounded object-cover"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{currentTrack.title}</p>
              <p className="text-xs text-muted-foreground truncate">{currentTrack.artist}</p>
            </div>
            {slowedChip}
            <button onClick={togglePlay} disabled={noAudio} className="p-2 text-foreground hover:text-primary transition-colors disabled:opacity-30">
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button onClick={() => setIsMinimized(false)} className="p-2 text-muted-foreground hover:text-foreground">
              <ChevronUp className="w-4 h-4" />
            </button>
            <button onClick={closePlayer} className="p-2 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Expanded View */
          <div className="px-4 py-3 md:px-6">
            <div className="flex items-center gap-4">
              {/* Track Info */}
              <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none md:w-64">
                <img
                  src={coverThumb(currentTrack.cover_art_url)}
                  alt={currentTrack.title}
                  className="w-12 h-12 md:w-14 md:h-14 rounded-lg object-cover shadow-lg"
                />
                <div className="min-w-0">
                  <Link
                    to={currentTrack.free ? "/mr-cap-discography" : `/track/${currentTrack.slug}`}
                    className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate block"
                  >
                    {currentTrack.title}
                  </Link>
                  <p className="text-xs text-muted-foreground truncate">
                    {currentTrack.artist}
                    {currentTrack.featured_artists && ` ft. ${currentTrack.featured_artists}`}
                  </p>
                </div>
                {slowedChip}
              </div>

              {/* Controls + Scrubber */}
              <div className="hidden md:flex flex-col items-center flex-1 gap-1">
                <div className="flex items-center gap-3">
                  <button
                    onClick={toggleShuffle}
                    className={cn("p-1.5 transition-colors", isShuffled ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                    title={isShuffled ? "Shuffle on" : "Shuffle off"}
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                  <button onClick={prevTrack} disabled={!hasPrev} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30">
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={togglePlay}
                    disabled={noAudio}
                    className="p-2 candy-sheen text-foreground rounded-full transition-colors disabled:opacity-30"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <button onClick={nextTrack} disabled={!hasNext} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30">
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    onClick={cycleRepeat}
                    className={cn("p-1.5 transition-colors", repeatMode !== 'off' ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                    title={repeatMode === 'one' ? "Repeat one" : repeatMode === 'all' ? "Repeat all" : "Repeat off"}
                  >
                    {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex items-center gap-2 w-full max-w-md">
                  <span className="text-[10px] text-muted-foreground w-8 text-right tabular-nums font-mono">{formatTime(currentTime)}</span>
                  <Slider
                    value={[currentTime]}
                    max={duration || 100}
                    step={1}
                    onValueChange={handleSeek}
                    className="flex-1"
                  />
                  <span className="text-[10px] text-muted-foreground w-8 tabular-nums font-mono">{formatTime(duration)}</span>
                </div>
              </div>

              {/* Volume + Queue + Share + Actions */}
              <div className="hidden md:flex items-center gap-2 w-56 justify-end">
                <button
                  onClick={() => shareMusic({ title: currentTrack.title, artist: currentTrack.artist, slug: currentTrack.slug })}
                  className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  title="Share"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={toggleQueue}
                  className={cn("p-1.5 transition-colors", isQueueOpen ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                  title="Queue"
                >
                  <ListMusic className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setVolume(volume === 0 ? 0.8 : 0)}
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <Slider
                  value={[volume * 100]}
                  max={100}
                  step={1}
                  onValueChange={(v) => setVolume(v[0] / 100)}
                  className="w-20"
                />
              </div>

              {/* Mobile play + minimize */}
              <div className="flex md:hidden items-center gap-1">
                <button onClick={togglePlay} disabled={noAudio} className="p-2 text-foreground disabled:opacity-30">
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
                <button onClick={() => setIsMinimized(true)} className="p-2 text-muted-foreground">
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button onClick={closePlayer} className="p-2 text-muted-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mobile scrubber */}
            <div className="flex md:hidden items-center gap-2 mt-2">
              <span className="text-[10px] text-muted-foreground w-8 text-right tabular-nums font-mono">{formatTime(currentTime)}</span>
              <Slider
                value={[currentTime]}
                max={duration || 100}
                step={1}
                onValueChange={handleSeek}
                className="flex-1"
              />
              <span className="text-[10px] text-muted-foreground w-8 tabular-nums font-mono">{formatTime(duration)}</span>
            </div>

            {noAudio && (
              <p className="text-xs text-muted-foreground text-center mt-1 italic">
                Audio coming soon, track preview only
              </p>
            )}
          </div>
        )}
      </div>
      <QueueDrawer />
    </>
  );
};

export default StickyPlayer;

import { Play, Pause, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRef, useState, useEffect } from "react";
import { trackMusicPlay } from "@/components/GoogleAnalytics";
import { gsap } from "@/hooks/useGSAP";
import albumArtOfIsm from "@/assets/album-art-of-ism.webp";
import SectionShell from "@/components/home/SectionShell";
import AudioWaveform from "@/components/home/AudioWaveform";
import "@/components/home/release-vinyl.css";

const ReleaseSpotlight = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const recordRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        void audioRef.current.play().then(() => {
          trackMusicPlay("Words Of ISM");
        }).catch(() => setIsPlaying(false));
      }
    }
  };

  // Vinyl rotation when playing
  useEffect(() => {
    const record = recordRef.current;
    if (!record) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      gsap.set(record, { rotation: 0 });
      return;
    }

    if (isPlaying) {
      const tween = gsap.to(record, {
        rotation: "+=360",
        delay: 0.8,
        duration: 4,
        ease: "none",
        repeat: -1,
      });
      return () => { tween.kill(); };
    }
    const reset = gsap.to(record, { rotation: 0, duration: 0.8, ease: "power2.out" });
    return () => { reset.kill(); };
  }, [isPlaying]);

  // Pulsing glow when playing
  useEffect(() => {
    if (!glowRef.current) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    if (isPlaying) {
      const tween = gsap.to(glowRef.current, {
        opacity: 0.7,
        scale: 1.15,
        duration: 1.4,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
      });
      return () => {
        tween.kill();
        if (glowRef.current) gsap.set(glowRef.current, { opacity: 0.2, scale: 1 });
      };
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!sectionRef.current) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      if (!reduce) {
        gsap.to(coverRef.current, {
          yPercent: -10,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      }

      gsap.fromTo(
        infoRef.current,
        { y: reduce ? 0 : 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: reduce ? 0.5 : 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 75%",
            toggleActions: "play none none reverse",
          },
        }
      );

      gsap.fromTo(
        coverRef.current,
        { scale: reduce ? 1 : 0.9, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: reduce ? 0.5 : 1.2,
          ease: "power3.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={sectionRef}>
      <SectionShell
        index="02"
        eyebrow="Featured Release"
        title={null}
        className="overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-background via-card/30 to-background pointer-events-none" />
        <audio ref={audioRef} src="/audio/art-of-ism-words-of-ism.mp3" onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onEnded={() => setIsPlaying(false)} onError={() => setIsPlaying(false)} />

        <div className="grid md:grid-cols-[1fr_1.2fr] gap-8 md:gap-14 items-center relative z-10">
          {/* Cover Art */}
          <div ref={coverRef} className="relative group will-change-transform">
            {/* Pulsing glow */}
            <div
              ref={glowRef}
              className="absolute -inset-8 rounded-full bg-primary/20 blur-3xl pointer-events-none"
              style={{ opacity: 0.2 }}
              aria-hidden="true"
            />
            <div ref={recordRef} className={`release-record${isPlaying ? " is-playing" : ""}`}>
              <div className="release-record__grooves" aria-hidden="true" />
              <img
                src={albumArtOfIsm}
                alt="The Art of ISM album artwork"
                className="release-record__cover"
                loading="lazy"
                decoding="async"
              />
              <span className="release-record__spindle" aria-hidden="true" />
            </div>
            <Button variant="ghost" onClick={togglePlay} aria-label={isPlaying ? "Pause featured release" : "Play featured release"} className="absolute inset-0 w-full h-full rounded-2xl bg-transparent hover:bg-transparent focus-visible:ring-primary">
              <span className="w-20 h-20 rounded-full bg-primary/90 flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300">
                {isPlaying ? (
                  <Pause className="w-8 h-8 text-primary-foreground" fill="currentColor" />
                ) : (
                  <Play className="w-8 h-8 text-primary-foreground ml-1" fill="currentColor" />
                )}
              </span>
            </Button>
          </div>

          {/* Info */}
          <div ref={infoRef} className="flex flex-col justify-center will-change-transform">
            <div className="inline-flex items-center gap-2 mb-4">
              <span className="px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold uppercase tracking-wider">
                Featured Release
              </span>
              <span className="text-muted-foreground text-xs">2019</span>
            </div>

            <h2 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-3">
              The Art of{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-cap-gold">
                ISM
              </span>
            </h2>

            <p className="text-muted-foreground text-lg mb-2 font-light">
              Mr. CAP · 11 Tracks
            </p>

            <p className="text-muted-foreground text-sm leading-relaxed mb-6 max-w-lg">
              The statement album, released through Sony Music / The Orchard.
              A philosophy pressed to wax, with production by Patrick "Ciddi Boy"
              Rodriguez.
            </p>

            {/* Audio Waveform */}
            <div className="mb-6">
              <AudioWaveform audioEl={audioRef.current} active={isPlaying} bars={32} />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="flux"
                size="lg"
                className="rounded-full"
                onClick={togglePlay}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? "Pause Preview" : "Play \"Words Of ISM\""}
              </Button>
              <Button variant="fluxOutline" size="lg" className="rounded-full" asChild>
                <a
                  href="https://music.apple.com/us/album/the-art-of-ism/1480463642"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="w-4 h-4" />
                  Stream Album
                </a>
              </Button>
            </div>
          </div>
        </div>
      </SectionShell>
    </div>
  );
};

export default ReleaseSpotlight;

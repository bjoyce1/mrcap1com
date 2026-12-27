import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from "react";
import { ArrowRight, List, Volume2, VolumeX } from "lucide-react";
import MotionToggle from "@/components/MotionToggle";
import { trackEvent } from "@/components/GoogleAnalytics";
import { coverLarge, coverThumb } from "@/components/music/catalog";
import { useMediaMatch } from "@/components/whois/motionUtils";
import { cn } from "@/lib/utils";
import { useAudioAnalyzerStore } from "@/stores/audioAnalyzerStore";
import { usePlayerStore, type Album, type Track } from "@/stores/playerStore";
import extLg from "@/assets/recordstore/ext-lg.webp";
import extSm from "@/assets/recordstore/ext-sm.webp";
import backLg from "@/assets/recordstore/back-lg.webp";
import backSm from "@/assets/recordstore/back-sm.webp";
import furnLg from "@/assets/recordstore/furn-lg.webp";
import furnSm from "@/assets/recordstore/furn-sm.webp";
import roomLg from "@/assets/recordstore/room-lg.webp";
import roomSm from "@/assets/recordstore/room-sm.webp";
import glow from "@/assets/recordstore/neon-glow.webp";
import shopBin from "@/assets/recordstore/shop.bin?url";
import { Btn, CdPanel, CounterPanel, CratePanel, HifiPanel, ListenPanel } from "./Panels";
import type { Hit, Shop } from "./shop/engine";
import { makePlan, STOPS, uOfCard, uOfStop, whereAt, type StopId } from "./shop/path";
import { Sfx } from "./shop/sfx";
import { albumSleeve, buildCrate, cdAlbums, nextSleeve, priceLabel, type Sleeve } from "./stock";
import "./store.css";

const VINYL_URL = "https://elasticstage.com/mrcap/releases/the-art-of-ism-album";
/** Safari only lets a song start right on the tap, so it can't wait for the needle. */
const NEEDS_TAP = typeof navigator !== "undefined" && /^((?!chrome|android|crios|fxios).)*safari|iphone|ipad/i.test(navigator.userAgent);

/** Seconds from the street, through the door, to the crates. */
const WALK_IN = 4.2;

interface Props {
  albums: Album[];
  tracks: Track[];
  mostPlayed: Track[];
  calm: boolean;
  onList: () => void;
  onFail: () => void;
}
type Held = { kind: "card" | "cd"; i: number; sleeve: Sleeve; back: boolean };

/**
 * The shop itself: one tall section, with the room pinned behind it. Scrolling
 * walks the floor and flips the crate; every action also has a real button.
 */
export default function RecordStore({ albums, tracks, mostPlayed, calm, onList, onFail }: Props) {
  const cards = useMemo(() => buildCrate(albums, tracks), [albums, tracks]);
  const cds = useMemo(() => cdAlbums(albums, tracks), [albums, tracks]);
  const plan = useMemo(() => makePlan(cards.length), [cards.length]);
  const easel = useMemo(() => {
    const a = albums.find((x) => x.slug === "the-art-of-ism");
    return a ? albumSleeve(a, tracks) : null;
  }, [albums, tracks]);
  const sleeves = useMemo(() => cards.flatMap((c) => (c.type === "sleeve" ? [c.sleeve] : [])), [cards]);
  const wall = useMemo(() => sleeves.filter((s) => s.kind === "album").slice(0, 5), [sleeves]);
  const posters = useMemo(() => sleeves.filter((s) => s.kind === "single").slice(0, 4), [sleeves]);

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shop = useRef<Shop | null>(null);
  const sfx = useRef<Sfx>();
  if (!sfx.current) sfx.current = new Sfx(() => useAudioAnalyzerStore.getState().getContext());

  const [ready, setReady] = useState(false);
  const [at, setAt] = useState<{ stop: StopId; card: number; in: boolean }>({ stop: "door", card: 0, in: false });
  const [held, setHeldState] = useState<Held | null>(null);
  const [hand, setHand] = useState<Sleeve | null>(null);
  const [dropping, setDropping] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [walking, setWalking] = useState(false);
  const heldRef = useRef<Held | null>(null);
  const takenAt = useRef(0);
  const want = useRef<{ i: number; t: number }>({ i: 0, t: 0 });
  const phone = useMediaMatch("(max-width: 900px)");

  const current = usePlayerStore((s) => s.currentTrack);
  const playing = usePlayerStore((s) => s.isPlaying);
  const slowed = usePlayerStore((s) => s.slowed);
  const barUp = usePlayerStore((s) => (s.isPlayerVisible && s.currentTrack ? (s.isMinimized ? "min" : "full") : "none"));

  const setHeld = useCallback((h: Held | null) => {
    heldRef.current = h;
    setHeldState(h);
  }, []);

  // ---- scroll in, place in the shop out
  const readU = useCallback(() => {
    const s = section.current, h = stage.current?.clientHeight || 1;
    return s ? Math.min(plan.total, Math.max(0, -s.getBoundingClientRect().top / h)) : 0;
  }, [plan]);
  const toU = useCallback((u: number, smooth: boolean) => {
    const s = section.current, h = stage.current?.clientHeight || 1;
    if (!s) return;
    window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY + u * h, behavior: smooth && !calm ? "smooth" : ("instant" as ScrollBehavior) });
  }, [calm]);

  const putBack = useCallback(() => {
    shop.current?.putBack();
    setHeld(null);
  }, [setHeld]);

  useEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      const u = readU(), w = whereAt(plan, u), card = Math.round(w.card);
      shop.current?.scroll(u);
      // the headline stays out on the street as you walk past it
      const past = u > 0.42;
      stage.current?.style.setProperty("--rs-in", Math.min(1, Math.max(0, (u - 0.08) / 0.34)).toFixed(3));
      setAt((p) => (p.stop === w.stop && p.card === card && p.in === past ? p : { stop: w.stop, card, in: past }));
      if (heldRef.current && Math.abs(u - takenAt.current) > 0.3) putBack();
    };
    const on = () => (raf ||= requestAnimationFrame(run));
    run();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [plan, readU, putBack]);

  useEffect(() => {
    if (at.stop !== "door") trackEvent("shop_stop", { stop: at.stop });
  }, [at.stop]);

  // ---- the 3D room
  useEffect(() => {
    let dead = false, engine: Shop | null = null;
    const c = canvas.current!, low = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
    const off: (() => void)[] = [];
    let arrive = 0;
    off.push(() => clearTimeout(arrive));
    void import("./shop/engine")
      .then(({ Shop }) => {
        if (dead) return;
        const slots = mostPlayed.slice(0, 5).map((t) => ({ cover: t.cover_art_url }));
        engine = shop.current = new Shop({
          canvas: c,
          assets: { shop: shopBin, ext: extSm, room: roomSm, furn: furnSm, back: backSm, fine: low ? undefined : { ext: extLg, room: roomLg, furn: furnLg, back: backLg }, glow, sky: "/images/covers/opt/houston-dusk-1600.webp" },
          stock: { plan, cards, cds, wall, posters, slots, easel },
          cover: (u, big) => (big ? coverLarge(u) : coverThumb(u)),
          sfx: sfx.current!,
          low,
          calm,
          onReady: () => !dead && setReady(true),
          onWalk: (s) => {
            // the card waits until you are through the door
            setWalking(true);
            clearTimeout(arrive);
            arrive = window.setTimeout(() => setWalking(false), s * 800);
          },
        });
        engine.scroll(readU(), true);
        let seen = true;
        const run = () => (seen && !document.hidden ? engine!.start() : engine!.stop());
        const io = new IntersectionObserver(([e]) => {
          seen = e.isIntersecting;
          run();
        });
        io.observe(section.current!);
        const ro = new ResizeObserver(() => engine!.resize());
        ro.observe(stage.current!);
        document.addEventListener("visibilitychange", run);
        const lost = (e: Event) => {
          e.preventDefault();
          onFail();
        };
        c.addEventListener("webglcontextlost", lost);
        off.push(() => io.disconnect(), () => ro.disconnect(), () => document.removeEventListener("visibilitychange", run), () => c.removeEventListener("webglcontextlost", lost));
        if (import.meta.env.DEV) (window as unknown as { __shop?: Shop }).__shop = engine;
        return engine.load();
      })
      .catch((e) => {
        if (dead) return;
        console.warn("Record shop fell back to the list:", e);
        onFail();
      });
    return () => {
      dead = true;
      off.forEach((f) => f());
      engine?.dispose();
      shop.current = null;
      setReady(false);
    };
  }, [plan, cards, cds, wall, posters, easel, mostPlayed, calm, readU, onFail]);

  // ---- the site player drives the turntable
  useEffect(() => {
    if (!ready) return;
    const push = () => {
      const s = usePlayerStore.getState(), t = s.currentTrack;
      shop.current?.setPlayer({
        has: !!t,
        playing: s.isPlaying,
        progress: s.duration > 0 ? s.currentTime / s.duration : 0,
        slowed: s.slowed,
        slot: t ? mostPlayed.findIndex((m) => m.id === t.id) : -1,
        title: t?.title ?? "",
        cover: t?.cover_art_url ?? null,
      });
    };
    push();
    return usePlayerStore.subscribe(push);
  }, [ready, mostPlayed]);

  // ---- what you carry to the counter gets rung up
  useEffect(() => {
    if (!ready) return;
    const sells = hand && hand.priceCents > 0 && hand.playable.length > 0;
    shop.current?.setCounter(sells ? hand : null, sells ? priceLabel(hand.priceCents) : "");
  }, [ready, hand]);

  // ---- things you can do
  const wake = () => sfx.current!.unlock();
  const go = useCallback((id: StopId, dur?: number) => {
    const u = uOfStop(plan, id);
    if (heldRef.current) putBack();
    toU(u, false);
    shop.current?.fly(u, dur);
  }, [plan, toU, putBack]);

  const toCard = useCallback((i: number, smooth = true) => {
    want.current = { i, t: performance.now() };
    toU(uOfCard(plan, i), smooth);
  }, [plan, toU]);

  const step = useCallback((d: 1 | -1) => {
    const from = performance.now() - want.current.t < 700 ? want.current.i : Math.round(whereAt(plan, readU()).card);
    let i = from + d;
    while (i > 0 && i < cards.length && cards[i].type === "divider") i += d;
    if (i < 0 || i >= cards.length || cards[i].type === "divider") return;
    if (heldRef.current) putBack();
    toCard(i);
  }, [cards, plan, readU, toCard, putBack]);

  const take = useCallback((kind: "card" | "cd", i: number) => {
    if (kind === "card") i = nextSleeve(cards, i);
    const c = cards[i], sleeve = kind === "cd" ? cds[i] : c?.type === "sleeve" ? c.sleeve : null;
    if (!sleeve) return;
    const u = kind === "card" ? uOfCard(plan, i) : readU();
    if (Math.abs(u - readU()) > 0.01) {
      toU(u, false);
      if (Math.abs(u - readU()) > 1 || at.stop !== "crates") shop.current?.fly(u);
    }
    takenAt.current = u;
    setHeld({ kind, i, sleeve, back: false });
    setHand(sleeve);
    shop.current?.take(kind, i);
    trackEvent("record_pull", { item_name: sleeve.title, format: kind === "cd" ? "cd" : "vinyl" });
  }, [cards, cds, plan, readU, toU, setHeld, at.stop]);

  const turn = useCallback((to?: boolean) => {
    const h = heldRef.current;
    if (!h) return;
    const back = to ?? !h.back;
    if (to === undefined) shop.current?.turn(back);
    if (back !== h.back) setHeld({ ...h, back });
  }, [setHeld]);

  const play = useCallback((s: Sleeve, i = 0) => {
    const list = s.playable;
    if (!list.length) return;
    const start = () => {
      const p = usePlayerStore.getState();
      p.playTrack(list[i], list, i);
      if (window.matchMedia("(max-width: 900px)").matches) p.setIsMinimized(true);
    };
    setHand(s);
    trackEvent("record_drop", { item_name: list[i].title });
    usePlayerStore.getState().pause();
    if (NEEDS_TAP) start();
    const landed = shop.current?.drop(list[i].cover_art_url || s.cover);
    setDropping(list[i].title);
    setHeld(null); // the engine puts the sleeve away once the record is out
    const u = uOfStop(plan, "hifi");
    toU(u, false);
    shop.current?.fly(u, 1.15, 0.42);
    void Promise.resolve(landed).then(() => {
      setDropping(null);
      if (!NEEDS_TAP) start();
    });
  }, [plan, toU, setHeld]);

  const slot = useCallback((i: number) => {
    const t = mostPlayed[i], p = usePlayerStore.getState();
    if (!t?.audio_url) return;
    sfx.current!.button();
    if (p.currentTrack?.id === t.id) return p.togglePlay();
    const list = mostPlayed.filter((x) => x.audio_url);
    p.playTrack(t, list, list.indexOf(t));
    if (phone) p.setIsMinimized(true);
  }, [mostPlayed, phone]);

  const slow = () => {
    const p = usePlayerStore.getState();
    p.setSlowed(!p.slowed);
    trackEvent("tape_deck", { slowed: !p.slowed });
  };
  const toggle = () => {
    const p = usePlayerStore.getState();
    if (!p.currentTrack) return;
    if (p.isPlaying) sfx.current!.lift();
    else sfx.current!.needle();
    p.togglePlay();
  };

  // ---- hands on the canvas
  const drag = useRef<{ x: number; y: number; px: number; t: number; v: number; moved: boolean } | null>(null);
  const ndc = (e: PE) => {
    const r = canvas.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1] as const;
  };
  const down = (e: PE) => {
    wake();
    drag.current = { x: e.clientX, y: e.clientY, px: e.clientX, t: e.timeStamp, v: 0, moved: false };
    if (heldRef.current) canvas.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PE) => {
    const [x, y] = ndc(e), d = drag.current, s = shop.current;
    if (e.pointerType === "mouse") s?.pointer(x, -y);
    if (d) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) d.moved = true;
      if (heldRef.current && d.moved) {
        const dx = (e.clientX - d.px) * 0.0085, dt = Math.max(1, e.timeStamp - d.t) / 1000;
        d.v = d.v * 0.6 + (dx / dt) * 0.4;
        s?.drag(dx, e.pointerType === "mouse" ? e.movementY * 0.003 : 0);
        d.px = e.clientX;
        d.t = e.timeStamp;
      }
      return;
    }
    if (e.pointerType !== "mouse" || !s) return;
    const h = s.hit(x, y);
    s.setHover(h);
    canvas.current!.style.cursor = h ? (h.kind === "held" ? "grab" : "pointer") : "";
  };
  const up = (e: PE) => {
    const d = drag.current, s = shop.current;
    drag.current = null;
    if (!d || !s) return;
    if (d.moved) {
      if (heldRef.current) turn(s.release(Math.max(-14, Math.min(14, d.v))));
      return;
    }
    if (e.type === "pointercancel") return;
    const [x, y] = ndc(e);
    act(s.hit(x, y));
  };
  const act = (h: Hit | null) => {
    if (!h) return void (heldRef.current && putBack());
    if (h.kind === "held") return turn();
    if (h.kind === "door") return at.stop === "door" ? go("crates", WALK_IN) : undefined;
    if (h.kind === "card") return h.i === Math.round(whereAt(plan, readU()).card) || at.stop !== "crates" ? take("card", h.i) : (putBack(), toCard(h.i));
    if (h.kind === "wall" || h.kind === "poster") {
      const s = (h.kind === "wall" ? wall : posters)[h.i];
      return take("card", cards.findIndex((c) => c.type === "sleeve" && c.sleeve.id === s.id));
    }
    if (h.kind === "cd") return take("cd", h.i);
    if (h.kind === "slot") return at.stop === "listen" ? slot(h.i) : go("listen");
    if (h.kind === "easel") return at.stop === "counter" ? easel && take("card", cards.findIndex((c) => c.type === "sleeve" && c.sleeve.id === easel.id)) : go("counter");
    if (at.stop !== "hifi") return go("hifi");
    return h.kind === "deck" ? slow() : toggle();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || t.closest?.("input,textarea,select,[role=slider],[role=dialog]") || document.querySelector("[role=dialog]")) return;
      const r = section.current?.getBoundingClientRect();
      if (!r || r.bottom < innerHeight * 0.5) return;
      if (e.key === "Escape" && heldRef.current) return putBack();
      if (whereAt(plan, readU()).stop !== "crates" || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      sfx.current!.unlock();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [plan, readU, step, putBack]);

  const singles = sleeves.filter((s) => s.kind === "single").length;
  const newest = sleeves.find((s) => s.kind === "single" && s.playable.length) ?? null;
  const handProps = { held, onTurn: () => turn(), onPutBack: putBack, onPlay: play, onCounter: () => (sfx.current!.register(), go("counter")) };

  return (
    <section ref={section} className="rs-shop" style={{ height: `calc(${(plan.total + 1).toFixed(3)} * 100svh)` }} aria-label="Mr. CAP's record shop" onPointerDownCapture={wake} onKeyDownCapture={wake}>
      <div ref={stage} className="rs-stage" data-stop={at.stop} data-bar={barUp} data-held={held ? "" : undefined} data-walking={walking ? "" : undefined}>
        <picture>
          <source media="(max-aspect-ratio: 9/10)" srcSet="/images/recordstore/door-tall.webp" />
          <img className="rs-poster" src="/images/recordstore/door-wide.webp" alt="" {...{ fetchpriority: "high" }} />
        </picture>
        <canvas ref={canvas} className={cn("rs-canvas", ready && "is-ready")} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => shop.current?.setHover(null)} aria-hidden />

        <div className="rs-hud">
          <div className="rs-rail">
            <nav className="rs-stops" aria-label="Around the shop">
            {STOPS.map((s) => (
              <button key={s.id} type="button" onClick={() => go(s.id)} aria-current={at.stop === s.id ? "true" : undefined}>
                {s.name}
              </button>
            ))}
          </nav>
          <div className="rs-tools">
            <button type="button" onClick={onList}>
              <List className="h-4 w-4" aria-hidden /> <span>Browse as a list</span>
            </button>
            <button
              type="button"
              aria-pressed={sound}
              aria-label="Shop sounds"
              title={sound ? "Shop sounds are on" : "Shop sounds are off"}
              onClick={() => {
                sfx.current!.on = !sound;
                setSound(!sound);
              }}
            >
              {sound ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
            </button>
            <MotionToggle variant="inline" className="rs-motion" />
          </div>
          </div>

          <div className={cn("rs-door", !at.in && "is-here")} aria-hidden={at.in} {...(at.in ? { inert: "" as unknown as undefined } : {})}>
            <h1>Mr. CAP's music, all under one roof</h1>
            <p>
              Flip through {singles} singles and {albums.length} albums. Pull a sleeve, turn it over, drop the needle.
            </p>
            <Btn tone="gold" onClick={() => go("crates", WALK_IN)}>
              Walk in <ArrowRight className="h-5 w-5" aria-hidden />
            </Btn>
          </div>

          <div className="rs-panel" key={at.stop}>
            {at.stop === "crates" && <CratePanel {...handProps} cards={cards} at={held?.kind === "card" ? held.i : at.card} onStep={step} onSection={(i) => toCard(nextSleeve(cards, i))} onPull={() => take("card", at.card)} />}
            {at.stop === "cds" && <CdPanel {...handProps} cds={cds} onPull={(i) => take("cd", i)} />}
            {at.stop === "listen" && <ListenPanel tracks={mostPlayed} currentId={current?.id} playing={playing} onPlay={slot} />}
            {at.stop === "hifi" && <HifiPanel track={current} playing={playing} slowed={slowed} dropping={dropping} onToggle={toggle} onSlow={slow} first={newest} onFirst={() => newest && play(newest)} />}
            {at.stop === "counter" && <CounterPanel sleeve={hand} vinylUrl={easel ? VINYL_URL : null} onCrates={() => go("crates")} onVinyl={() => trackEvent("begin_checkout", { item_name: "The Art of ISM Vinyl", value: 31.9, currency: "USD" })} />}
          </div>
          {!ready && at.stop !== "door" && <p className="rs-wait" role="status">Turning the lights on</p>}
        </div>
      </div>
    </section>
  );
}

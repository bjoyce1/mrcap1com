import { useEffect, useRef, type CSSProperties } from "react";
import { useTraffic } from "./Marquee";
import { mountFreeway } from "./freeway";
import { CITY_LANES } from "./traffic";

// The living Houston night behind the game: the Breakthrough Houston night, full-bleed, the side roads, the elevated freeway drawn by freeway.ts (decks, signs, lamps and
// cars on one projection), distant running lights in the skyline lanes, rolling purple Mixhouse smoke, skyline equalizer bars, searchlights,
// a night chopper and fireworks. It stays in view while the page scrolls, and reacts to both the spin state and the
// specific hit type (data-lg-stage / data-lg-level / data-lg-hit on .legends-world, set by stage.ts). Decoration only.
const art = (name: string) => `/games/spc-legends/marquee/${name}.webp`;

// Firework bursts: [left %, top %, colour, which hit level fires it first].
const BURSTS: [number, number, string, number][] = [
  [10, 22, "#ffd76a", 1],
  [90, 20, "#c084fc", 1],
  [88, 16, "#ff63d2", 2],
  [24, 12, "#7ce7ff", 2],
  [16, 32, "#ffd76a", 2],
  [82, 30, "#ff4fd8", 2],
  [76, 26, "#ffd76a", 3],
  [50, 9, "#c56bff", 3],
  [6, 38, "#ff8a3d", 3],
  [94, 36, "#38bdf8", 3],
];

/** A set of firework bursts for a container; shared by the backdrop sky and the cabinet header. */
export function Fireworks({ bursts = BURSTS }: { bursts?: [number, number, string, number][] }) {
  return (
    <div className="lw-fireworks" aria-hidden="true">
      {bursts.map(([x, y, c, level], i) => (
        <span
          key={i}
          className={`lw-fw is-l${level}`}
          style={{ left: `${x}%`, top: `${y}%`, "--c": c, "--d": `${(i % 4) * 0.22 + (level - 1) * 0.1}s` } as CSSProperties}
        >
          {Array.from({ length: 12 }, (_, k) => (
            <i key={k} style={{ "--a": `${k * 30}deg` } as CSSProperties} />
          ))}
        </span>
      ))}
    </div>
  );
}

function City({ side }: { side: "left" | "right" }) {
  const traffic = useRef<HTMLDivElement>(null);
  useTraffic(traffic, CITY_LANES[side]);
  return (
    <div className={`lw-city is-${side}`}>
      <img src={art(`city-${side}`)} alt="" />
      <span className="lw-windows" />
      <div className="lw-traffic" ref={traffic} />
    </div>
  );
}

function FreewayDeck() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => (host.current ? mountFreeway(host.current) : undefined), []);
  return <div className="lw-freeway" ref={host} />;
}

/** Phones and narrow tablets: one compact through-road at the end of the hero, where the cabinet cannot cover it. */
export function HeroRoad() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => (host.current ? mountFreeway(host.current, true) : undefined), []);
  return <div className="hero-road" ref={host} aria-hidden="true" />;
}

export function Backdrop() {
  return (
    <div className="lg-world" aria-hidden="true">
      <div className="lw-view">
        <div className="lw-skyline">
          <img src="/games/spc-legends/wheel/spc-night.webp" alt="" width={1920} height={1080} decoding="async" />
        </div>
        <span className="lw-glow" />
        <span className="lw-lightning" />
        <span className="lw-crown-pillar" />
        <div className="lw-sky-beacon">
          <b className="is-bonus">713 HOUSTON BONUS</b>
          <b className="is-double-wild">713 MIXHOUSE ×2 WILD</b>
          <b className="is-multiplier">TRUNK BASS MULTIPLIER</b>
          <b className="is-unity">SOUTH PARK COALITION UNITY</b>
          <b className="is-sweep">H-TOWN LEGEND SWEEP</b>
        </div>
        <span className="lw-beam is-1" />
        <span className="lw-beam is-2" />
        <span className="lw-beam is-3" />
        <span className="lw-beam is-4" />
        <span className="lw-beam is-5" />
        <span className="lw-beam is-6" />
        <Fireworks />
        <i className="lw-plane"><b /></i>
        <i className="lw-chopper"><b /><span /></i>
        <div className="lw-equalizer">
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} style={{ "--i": i, "--h": `${28 + ((i * 19) % 64)}%` } as CSSProperties} />
          ))}
        </div>
        <City side="left" />
        <City side="right" />
        <FreewayDeck />
        <div className="lw-shockwaves">
          <i className="is-1" />
          <i className="is-2" />
          <i className="is-3" />
        </div>
        <div className="lw-smoke">
          <i /><i /><i /><i /><i /><i />
        </div>
        <div className="lw-embers">
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={{
                "--x": `${2 + ((i * 37) % 96)}%`,
                "--d": `${(i * 0.75) % 10}s`,
                "--s": `${7.5 + (i % 5) * 1.5}s`,
              } as CSSProperties}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The freeway skylines in the cabinet header's upper corners, with their own traffic. */
export function HeaderCity({ side }: { side: "left" | "right" }) {
  const traffic = useRef<HTMLDivElement>(null);
  useTraffic(traffic, CITY_LANES[side]);
  return (
    <span className={`ch-sky is-${side}`} aria-hidden="true">
      <img src={art(`city-${side}`)} alt="" />
      <span className="lw-windows" />
      <span className="lw-traffic" ref={traffic} />
    </span>
  );
}

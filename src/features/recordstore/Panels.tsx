import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import BuyButton from "@/components/music/BuyButton";
import { coverThumb, credit, fmtDuration } from "@/components/music/catalog";
import { cn } from "@/lib/utils";
import type { Track } from "@/stores/playerStore";
import { MarkerText } from "./MarkerText";
import { priceLabel, type Card, type Sleeve } from "./stock";

/** The paper cards that stand on the shelf at each stop. */
export function TalkerCard({ children, className, label, tab, at = 0 }: { children: ReactNode; className?: string; label: string; tab: string; at?: number }) {
  return (
    <section aria-label={label} className={cn("rs-card", className)}>
      {/* the tab sticks up where that section's divider does in the crate */}
      <span key={tab} aria-hidden className="rs-tab" style={{ left: `${8 + Math.min(1, at) * 50}%` }}>
        <MarkerText text={tab} size={19} color="#fbf0d3" />
      </span>
      <div className="rs-body">{children}</div>
    </section>
  );
}

export function Btn({ children, onClick, tone = "ink", disabled, label }: { children: ReactNode; onClick: () => void; tone?: "ink" | "line" | "gold"; disabled?: boolean; label?: string }) {
  return (
    <button type="button" className={cn("rs-btn", `rs-btn-${tone}`)} onClick={onClick} disabled={disabled} aria-label={label}>
      {children}
    </button>
  );
}

const Price = ({ cents }: { cents: number }) => (cents > 0 ? <MarkerText text={priceLabel(cents)} size={17} className="rs-price" /> : null);

function SleeveHead({ s }: { s: Sleeve }) {
  return (
    <header className="rs-head">
      <div className="min-w-0">
        <h2 className="rs-title">{s.title}</h2>
        <p className="rs-meta">{[s.credit, s.year].filter(Boolean).join(", ")}</p>
      </div>
      <Price cents={s.priceCents} />
    </header>
  );
}

/** What can be said about a sleeve that has nothing to play yet. */
const quiet = (s: Sleeve) => (s.kind === "album" ? "This one is on the shelf, but it is not streaming here yet." : "This single is not streaming here yet.");

interface HandProps {
  held: { sleeve: Sleeve; back: boolean; kind: "card" | "cd" } | null;
  onTurn: () => void;
  onPutBack: () => void;
  onPlay: (s: Sleeve, i?: number) => void;
  onCounter: () => void;
}

function HeldControls({ held, onTurn, onPutBack, onPlay, onCounter }: HandProps & { held: NonNullable<HandProps["held"]> }) {
  const { sleeve: s, back, kind } = held;
  return (
    <>
      <div className="rs-actions">
        <Btn key="main" tone="line" onClick={onTurn}>
          {kind === "cd" ? (back ? "Close the case" : "Open the case") : back ? "See the front" : "Turn it over"}
        </Btn>
        {s.playable.length > 0 && (
          <Btn onClick={() => onPlay(s)}>
            <Play className="h-4 w-4 fill-current" aria-hidden /> Drop the needle
          </Btn>
        )}
      </div>
      {(s.note || !s.playable.length) && <p className="rs-note">{s.note ?? quiet(s)}</p>}
      {back && s.kind === "album" && s.playable.length > 1 && (
        <ol className="rs-tracks" aria-label={`${s.title} track list`}>
          {s.playable.map((t, i) => (
            <li key={t.id}>
              <button type="button" onClick={() => onPlay(s, i)}>
                <span className="rs-num">{t.track_number ?? i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                <span className="rs-num">{fmtDuration(t.duration)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="rs-links">
        {s.freeHref && <Link to={s.freeHref}>Free MP3 by email</Link>}
        {s.priceCents > 0 && s.playable.length > 0 && (
          <button type="button" onClick={onCounter}>
            To the counter
          </button>
        )}
        <button type="button" onClick={onPutBack}>
          Put it back
        </button>
        <Link to={s.href}>{s.slug ? "Full page" : "Discography"}</Link>
      </p>
    </>
  );
}

export function CratePanel({ cards, at, onStep, onSection, onPull, ...hand }: HandProps & { cards: Card[]; at: number; onStep: (d: 1 | -1) => void; onSection: (i: number) => void; onPull: () => void }) {
  const card = cards[at];
  if (!card) return null;
  const sections = cards.map((c, i) => ({ c, i })).filter((x): x is { c: Extract<Card, { type: "divider" }>; i: number } => x.c.type === "divider");
  const here = [...sections].reverse().find((x) => x.i <= at)?.i;
  const held = hand.held;
  const nth = sections.findIndex((x) => x.i === here);
  return (
    <TalkerCard label="The crates" tab={sections[nth]?.c.label ?? "ALBUMS"} at={nth / Math.max(1, sections.length - 1)}>
      {card.type === "sleeve" ? <SleeveHead s={card.sleeve} /> : (
        <header className="rs-head">
          <h2 className="rs-title">{card.name}</h2>
        </header>
      )}
      {held ? (
        <HeldControls {...hand} held={held} />
      ) : (
        <>
          <div className="rs-actions">
            <Btn key="main" onClick={onPull}>Pull it out</Btn>
            <div className="rs-steps">
              <Btn tone="line" onClick={() => onStep(-1)} label="Previous record" disabled={at <= 1}>
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </Btn>
              <Btn tone="line" onClick={() => onStep(1)} label="Next record" disabled={at >= cards.length - 1}>
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Btn>
            </div>
          </div>
          <nav className="rs-tabs" aria-label="Sections in the crate">
            {sections.map(({ c, i }) => (
              <button key={c.key} type="button" onClick={() => onSection(i)} aria-current={here === i ? "true" : undefined}>
                {/\d/.test(c.label) ? c.label : c.name}
              </button>
            ))}
          </nav>
        </>
      )}
    </TalkerCard>
  );
}

export function CdPanel({ cds, onPull, ...hand }: HandProps & { cds: Sleeve[]; onPull: (i: number) => void }) {
  const held = hand.held;
  return (
    <TalkerCard label="CDs" tab="CDS" at={0.2}>
      {held ? (
        <>
          <SleeveHead s={held.sleeve} />
          <HeldControls {...hand} held={held} />
        </>
      ) : (
        <>
          <header className="rs-head">
            <h2 className="rs-title">From the CD years</h2>
          </header>
          <ul className="rs-pick">
            {cds.map((s, i) => (
              <li key={s.id}>
                <button type="button" onClick={() => onPull(i)}>
                  <img src={coverThumb(s.cover)} alt="" width={56} height={56} loading="lazy" />
                  <span className="min-w-0 flex-1">
                    <b>{s.title}</b>
                    <small>{s.year}</small>
                  </span>
                  <span className="rs-do">Pick it up</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </TalkerCard>
  );
}

export function ListenPanel({ tracks, currentId, playing, onPlay }: { tracks: Track[]; currentId?: string; playing: boolean; onPlay: (i: number) => void }) {
  return (
    <TalkerCard label="Listening station" tab="LISTEN" at={0.45}>
      <header className="rs-head">
        <div>
          <h2 className="rs-title">Most played</h2>
          <p className="rs-meta rs-wide">What people stream the most here. Press a button and listen.</p>
        </div>
      </header>
      <ol className="rs-pick">
        {tracks.map((t, i) => {
          const on = t.id === currentId;
          return (
            <li key={t.id}>
              <button type="button" onClick={() => onPlay(i)} disabled={!t.audio_url} aria-pressed={on && playing}>
                <span className={cn("rs-lamp", on && playing && "is-on")}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <b>{t.title}</b>
                  <small>{credit(t)}</small>
                </span>
                {on && playing ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="h-5 w-5 fill-current" aria-hidden />}
                <span className="sr-only">{on && playing ? "Pause" : "Play"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </TalkerCard>
  );
}

export function HifiPanel({ track, playing, slowed, dropping, onToggle, onSlow, onFirst, first }: { track: Track | null; playing: boolean; slowed: boolean; dropping: string | null; onToggle: () => void; onSlow: () => void; onFirst: () => void; first: Sleeve | null }) {
  const title = dropping ?? track?.title;
  return (
    <TalkerCard label="Hi-fi" tab="HI-FI" at={0.7}>
      <header className="rs-head">
        <div className="min-w-0">
          <h2 className="rs-title">{title ?? "Nothing on the platter"}</h2>
          <p className="rs-meta">{dropping ? "Coming out of the sleeve" : track ? credit(track) : "Pull a record from the crates, or start with the newest one."}</p>
        </div>
      </header>
      <div className="rs-actions">
        {title ? (
          <Btn onClick={onToggle} disabled={!!dropping}>
            {playing ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
            {playing ? "Lift the needle" : "Drop the needle"}
          </Btn>
        ) : first ? (
          <Btn onClick={onFirst}>
            <Play className="h-4 w-4 fill-current" aria-hidden /> Play {first.title}
          </Btn>
        ) : null}
      </div>
      <button type="button" role="switch" aria-checked={slowed} onClick={onSlow} className="rs-switch">
        <span aria-hidden className="rs-track"><i /></span>
        <span>
          <b>Slowed</b>
          <small>The tape deck plays any song slower and lower.</small>
        </span>
      </button>
    </TalkerCard>
  );
}

export function CounterPanel({ sleeve, vinylUrl, onCrates, onVinyl }: { sleeve: Sleeve | null; vinylUrl: string | null; onCrates: () => void; onVinyl: () => void }) {
  const buy = sleeve && sleeve.priceCents > 0 && sleeve.playable.length > 0;
  return (
    <TalkerCard label="Counter" tab="PAY HERE" at={0.95}>
      {buy ? (
        <>
          <SleeveHead s={sleeve} />
          <p className="rs-note">{sleeve.note} Yours to download and keep, straight after payment.</p>
          <div className="rs-actions">
            <BuyButton itemType={sleeve.kind === "album" ? "album" : "track"} itemId={sleeve.id} title={sleeve.title} priceCents={sleeve.priceCents} albumId={sleeve.track?.album_id} className="rs-btn rs-btn-gold" />
            <Btn tone="line" onClick={onCrates}>Keep digging</Btn>
          </div>
        </>
      ) : (
        <>
          <header className="rs-head">
            <div>
              <h2 className="rs-title">Ready to ring you up</h2>
              <p className="rs-meta">Pull a record and bring it here to buy the download.</p>
            </div>
          </header>
          <div className="rs-actions">
            <Btn onClick={onCrates}>Go to the crates</Btn>
          </div>
        </>
      )}
      <p className="rs-links">
        {vinylUrl && (
          <a href={vinylUrl} target="_blank" rel="noopener noreferrer" onClick={onVinyl}>
            Order The Art of ISM on vinyl, US$31.90 plus shipping
          </a>
        )}
        <a href="#early-access">Hear new music first</a>
      </p>
    </TalkerCard>
  );
}

// Pieces shared by the home page section and the /social hub: the account tiles, TikTok's live
// numbers, and a phone that steps through the latest TikToks like stories.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Eye, Heart } from "lucide-react";
import { trackEvent } from "@/components/GoogleAnalytics";
import type { TikTokProfile, TikTokVideo } from "@/hooks/useTikTokFeed";
import { SOCIAL_ACCOUNTS, account, type SocialAccount } from "./accounts";
import { SocialGlyph } from "./SocialGlyph";

export const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const count = (n: number) => new Intl.NumberFormat("en-US").format(n);
const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export const track = (platform: string, placement: string) => trackEvent("social_click", { platform, placement });

/** Outbound link to one account, measured. */
export function OutLink({ a, placement, className, style, children, label }: {
  a: SocialAccount; placement: string; className?: string; style?: CSSProperties; children: React.ReactNode; label?: string;
}) {
  return (
    <a href={a.url} target="_blank" rel="noopener noreferrer me" className={className} style={style}
      aria-label={label} onClick={() => track(a.id, placement)}>
      {children}
    </a>
  );
}

/** The light follows the pointer across a tile, in the platform's color. */
const follow = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

export function AccountTiles({ placement, full = false }: { placement: string; full?: boolean }) {
  return (
    <ul className={`sx-tiles${full ? " sx-tiles--full" : ""}`}>
      {SOCIAL_ACCOUNTS.map((a) => (
        <li key={a.id}>
          <a href={a.url} target="_blank" rel="noopener noreferrer me" className="sx-tile"
            style={{ "--brand": a.color } as CSSProperties} onPointerMove={follow} onClick={() => track(a.id, placement)}
            aria-label={`${a.action} Mr. CAP on ${a.name}, ${a.handle} (opens ${a.name})`}>
            <span className="sx-tile__glyph"><SocialGlyph id={a.id} /></span>
            <span className="sx-tile__text">
              <span className="sx-tile__name">{a.name}</span>
              <span className="sx-tile__handle">{a.handle}</span>
              {full && <span className="sx-tile__blurb">{a.blurb}</span>}
            </span>
            {full ? <span className="sx-tile__cta">{a.action} <ArrowUpRight aria-hidden="true" /></span> : <ArrowUpRight className="sx-tile__arrow" aria-hidden="true" />}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function TikTokStats({ profile }: { profile?: TikTokProfile | null }) {
  if (!profile) return null;
  const stats = [
    { n: profile.follower_count, label: "Followers" },
    { n: profile.likes_count, label: "Likes" },
    { n: profile.video_count, label: "Posts" },
  ].filter((s) => s.n > 0);
  if (!stats.length) return null;
  return (
    <dl className="sx-stats" aria-label="Live from TikTok">
      {stats.map((s) => (
        <div key={s.label}><dt>{s.label}</dt><dd>{count(s.n)}</dd></div>
      ))}
      <p className="sx-stats__src"><span className="sx-live" aria-hidden="true" /> Live on TikTok</p>
    </dl>
  );
}

const shortDate = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
/** TikTok titles carry their hashtags; the caption reads better without a wall of them. */
export const caption = (v: TikTokVideo) => {
  const text = (v.title || v.video_description || "").replace(/(\s#[\w.]+)+\s*$/u, "").replace(/\s+/g, " ").trim();
  return text || "New on TikTok";
};

const STEP_MS = 5200;

/** A phone playing the latest TikToks as stories: tap the sides to step, tap the middle to watch. */
export function PhoneFeed({ videos, profile, placement }: { videos: TikTokVideo[]; profile?: TikTokProfile | null; placement: string }) {
  const list = videos.slice(0, 8);
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [inView, setInView] = useState(false);
  const [still] = useState(reducedMotion);
  const ref = useRef<HTMLDivElement>(null);
  const tiktok = account("tiktok");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!list.length) return null;
  const v = list[i % list.length];
  const go = (d: number) => setI((n) => (n + d + list.length) % list.length);
  const running = !still && !hover && inView;

  return (
    <div className="sx-phone" ref={ref} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
      <div className="sx-phone__glow" aria-hidden="true" style={{ backgroundImage: `url("${v.cover_image_url}")` }} />
      <div className="sx-phone__body">
        <div className="sx-phone__screen">
          {list.map((p, k) => (
            <img key={p.id} src={p.cover_image_url} alt="" referrerPolicy="no-referrer" loading={k < 2 ? "eager" : "lazy"}
              className={k === i ? "is-on" : ""} width={540} height={960} />
          ))}
          <div className="sx-phone__shade" aria-hidden="true" />

          <div className="sx-phone__bars" aria-hidden="true">
            {list.map((p, k) => (
              <span key={p.id} className={k < i ? "is-done" : k === i ? "is-now" : ""}>
                {k === i && (
                  <i key={`${i}`} style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: running ? "running" : "paused" }}
                    onAnimationEnd={() => go(1)} />
                )}
              </span>
            ))}
          </div>

          <div className="sx-phone__top">
            {profile?.avatar_url && <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" width={36} height={36} />}
            <span><strong>mrcapism</strong><small>{shortDate(v.create_time)}</small></span>
            <OutLink a={tiktok} placement={`${placement}-phone`} className="sx-phone__follow">Follow</OutLink>
          </div>

          <button type="button" className="sx-phone__tap sx-phone__tap--prev" onClick={() => go(-1)} aria-label="Previous TikTok">
            <ChevronLeft aria-hidden="true" />
          </button>
          <a className="sx-phone__watch" href={v.share_url} target="_blank" rel="noopener noreferrer"
            onClick={() => track("tiktok", `${placement}-phone-post`)} aria-label={`Watch on TikTok: ${caption(v)}`}>
            <span className="sx-phone__caption">{caption(v)}</span>
            <span className="sx-phone__meta">
              {v.view_count > 0 && <span><Eye aria-hidden="true" /> {compact(v.view_count)}</span>}
              {v.like_count > 0 && <span><Heart aria-hidden="true" /> {compact(v.like_count)}</span>}
              <span className="sx-phone__open">Watch on TikTok <ArrowUpRight aria-hidden="true" /></span>
            </span>
          </a>
          <button type="button" className="sx-phone__tap sx-phone__tap--next" onClick={() => go(1)} aria-label="Next TikTok">
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

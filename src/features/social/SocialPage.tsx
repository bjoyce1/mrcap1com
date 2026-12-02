// /social: the official place to reach every Mr. CAP account. A wall of his real TikToks drifts
// behind the headline; then every account, the latest TikToks, the most watched YouTube videos,
// and Spotify's player.
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Eye, Heart, Play, Share2 } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import ObfuscatedMailto from "@/components/ObfuscatedMailto";
import { routeSeo } from "@/seo/routes";
import { useTikTokFeed, type TikTokVideo } from "@/hooks/useTikTokFeed";
import { useYouTubeFeed, type YouTubeVideo } from "@/hooks/useYouTubeFeed";
import { account } from "./accounts";
import { SocialGlyph } from "./SocialGlyph";
import { AccountTiles, OutLink, PhoneFeed, TikTokStats, caption, reducedMotion, track } from "./SocialParts";
import "./social.css";

const SPOTIFY_ID = "69pjfQNXA1xjusnI2wfgug";
const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const views = (s: string) => `${new Intl.NumberFormat("en-US").format(Number(s) || 0)} views`;

/** Columns of real TikTok covers drifting up and down behind the hero. */
function FeedWall({ videos }: { videos: TikTokVideo[] }) {
  const cols = useMemo(() => {
    if (!videos.length) return [];
    const out: TikTokVideo[][] = [[], [], [], []];
    videos.slice(0, 20).forEach((v, k) => out[k % 4].push(v));
    return out.filter((c) => c.length);
  }, [videos]);
  if (!cols.length) return <div className="sx-wall sx-wall--empty" aria-hidden="true" />;
  return (
    <div className={`sx-wall${reducedMotion() ? " is-still" : ""}`} aria-hidden="true">
      {cols.map((col, c) => (
        <div key={c} className={`sx-wall__col${c % 2 ? " is-down" : ""}`} style={{ animationDuration: `${70 + c * 12}s` }}>
          {[...col, ...col].map((v, k) => <img key={`${v.id}-${k}`} src={v.cover_image_url} alt="" referrerPolicy="no-referrer" loading="lazy" width={270} height={480} />)}
        </div>
      ))}
    </div>
  );
}

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = "https://mrcap1.com/social";
    track("share", "social-hero");
    try {
      if (navigator.share) return await navigator.share({ title: "Mr. CAP on social", url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* the visitor closed the share sheet */ }
  };
  return (
    <button type="button" className="sx-btn sx-btn--line" onClick={share}>
      {copied ? <><Check aria-hidden="true" /> Link copied</> : <><Share2 aria-hidden="true" /> Share this page</>}
    </button>
  );
}

function TikTokGrid({ videos }: { videos: TikTokVideo[] }) {
  return (
    <ul className="sx-posts">
      {videos.slice(0, 12).map((v) => (
        <li key={v.id}>
          <a href={v.share_url} target="_blank" rel="noopener noreferrer" className="sx-post" onClick={() => track("tiktok", "social-grid")}>
            <img src={v.cover_image_url} alt="" referrerPolicy="no-referrer" loading="lazy" width={270} height={480} />
            <span className="sx-post__shade" aria-hidden="true" />
            <span className="sx-post__play" aria-hidden="true"><Play /></span>
            <span className="sx-post__text">
              <span className="sx-post__cap">{caption(v)}</span>
              <span className="sx-post__meta">
                {v.view_count > 0 && <span><Eye aria-hidden="true" /> {compact(v.view_count)}</span>}
                {v.like_count > 0 && <span><Heart aria-hidden="true" /> {compact(v.like_count)}</span>}
              </span>
            </span>
            <span className="sr-only">(opens TikTok)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

function YouTubeStage({ videos }: { videos: YouTubeVideo[] }) {
  const ranked = useMemo(() => [...videos].sort((a, b) => Number(b.viewCount) - Number(a.viewCount)).slice(0, 6), [videos]);
  const [pick, setPick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const v = ranked[pick];
  if (!v) return null;
  return (
    <div className="sx-yt">
      <div className="sx-yt__stage">
        {playing ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`} title={v.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button type="button" className="sx-yt__poster" onClick={() => { setPlaying(true); track("youtube", "social-play"); }} aria-label={`Play ${v.title}`}>
            <img src={thumb(v.id)} alt="" loading="lazy" width={480} height={360} />
            <span className="sx-yt__play" aria-hidden="true"><Play /></span>
          </button>
        )}
      </div>
      <div className="sx-yt__side">
        <p className="sx-yt__now"><strong>{v.title}</strong><span>{views(v.viewCount)} · {new Date(v.publishedAt).getFullYear()}</span></p>
        <ol className="sx-yt__list">
          {ranked.map((r, k) => (
            <li key={r.id}>
              <button type="button" aria-pressed={k === pick} onClick={() => { setPick(k); setPlaying(false); }}>
                <img src={thumb(r.id)} alt="" loading="lazy" width={120} height={90} />
                <span><strong>{r.title}</strong><small>{views(r.viewCount)} · {r.duration}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default function SocialPage() {
  const tt = useTikTokFeed();
  const yt = useYouTubeFeed();
  const videos = tt.data?.videos ?? [];
  const tiktok = account("tiktok");
  const youtube = account("youtube");

  return (
    <>
      <SEO entry={routeSeo("/social")} />
      <div className="min-h-screen bg-background text-foreground">
        <Navigation />
        <main className="sx sx-page">
          <section className="sx-hero" aria-labelledby="sx-hero-title">
            <FeedWall videos={videos} />
            <div className="sx-wrap sx-hero__inner">
              <p className="sx-eyebrow"><span className="sx-live" aria-hidden="true" /> The official social hub</p>
              <h1 id="sx-hero-title" className="sx-title sx-title--xl">Mr. CAP. <em>Everywhere.</em></h1>
              <p className="sx-lede">Every official account, one tap away. Pick a platform and tap in, or bookmark this page for the next drop.</p>
              <div className="sx-actions">
                <OutLink a={tiktok} placement="social-hero" className="sx-btn sx-btn--candy"><SocialGlyph id="tiktok" /> Follow on TikTok</OutLink>
                <ShareButton />
              </div>
            </div>
          </section>

          <section className="sx-block" aria-labelledby="sx-accounts-title">
            <div className="sx-wrap">
              <h2 id="sx-accounts-title" className="sx-h2">Official accounts</h2>
              <AccountTiles placement="social-grid" full />
            </div>
          </section>

          {videos.length > 0 && (
            <section className="sx-block sx-block--tiktok" aria-labelledby="sx-tiktok-title">
              <div className="sx-wrap sx-split">
                <div className="sx-split__lead">
                  <h2 id="sx-tiktok-title" className="sx-h2">Latest on TikTok</h2>
                  <p className="sx-lede">Fresh from @mrcapism. Tap any post to watch it on TikTok.</p>
                  <TikTokStats profile={tt.data?.profile} />
                  <PhoneFeed videos={videos} profile={tt.data?.profile} placement="social" />
                </div>
                <div>
                  <TikTokGrid videos={videos} />
                  <OutLink a={tiktok} placement="social-tiktok-more" className="sx-more">See every post on TikTok <ArrowUpRight aria-hidden="true" /></OutLink>
                </div>
              </div>
            </section>
          )}

          {(yt.data?.length ?? 0) > 0 && (
            <section className="sx-block" aria-labelledby="sx-yt-title">
              <div className="sx-wrap">
                <div className="sx-head">
                  <h2 id="sx-yt-title" className="sx-h2">Most watched on YouTube</h2>
                  <OutLink a={youtube} placement="social-yt-sub" className="sx-more"><SocialGlyph id="youtube" /> Subscribe to @mrcap1</OutLink>
                </div>
                <YouTubeStage videos={yt.data!} />
              </div>
            </section>
          )}

          <section className="sx-block" aria-labelledby="sx-listen-title">
            <div className="sx-wrap">
              <div className="sx-head">
                <h2 id="sx-listen-title" className="sx-h2">Press play</h2>
                <OutLink a={account("apple")} placement="social-apple" className="sx-more"><SocialGlyph id="apple" /> Apple Music</OutLink>
              </div>
              <div className="sx-spotify">
                <iframe title="Mr. CAP on Spotify" src={`https://open.spotify.com/embed/artist/${SPOTIFY_ID}?utm_source=generator&theme=0`}
                  width="100%" height="352" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
              </div>
            </div>
          </section>

          <section className="sx-block sx-close">
            <div className="sx-wrap">
              <p className="sx-close__line">These are the only official Mr. CAP accounts.</p>
              <p className="sx-close__sub">Booking, press and business: <ObfuscatedMailto user="music" domain="mrcap1.com" subject="Hello from mrcap1.com/social" /></p>
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </>
  );
}

import { Pause, Play } from "lucide-react";
import { Link } from "react-router-dom";
import MotionToggle from "@/components/MotionToggle";
import BuyButton from "@/components/music/BuyButton";
import { coverImg, fmtDuration } from "@/components/music/catalog";
import { usePlayerStore, type Album, type Track } from "@/stores/playerStore";
import { albumSleeve, singleSections } from "./stock";
import "./store.css";

function PlayBtn({ track, queue }: { track: Track; queue: Track[] }) {
  const on = usePlayerStore((s) => s.currentTrack?.id === track.id && s.isPlaying);
  const mine = usePlayerStore((s) => s.currentTrack?.id === track.id);
  if (!track.audio_url) return <span className="rl-soon">Not streaming yet</span>;
  return (
    <button
      type="button"
      className="rl-play"
      aria-label={`${on ? "Pause" : "Play"} ${track.title}`}
      onClick={() => {
        const p = usePlayerStore.getState();
        if (mine) p.togglePlay();
        else p.playTrack(track, queue, Math.max(0, queue.indexOf(track)));
      }}
    >
      {on ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
    </button>
  );
}

/** The shop's inventory sheet: every release as plain rows, for quick finds, keyboards and screen readers. */
export default function CatalogList({ albums, tracks, top, onShop }: { albums: Album[]; tracks: Track[]; top: boolean; onShop?: () => void }) {
  const sections = singleSections(albums, tracks);
  const queue = sections.flatMap((x) => x.sleeves.flatMap((s) => s.playable));
  const Head = top ? "h1" : "h2";
  return (
    <section id="list" className="rl" data-top={top ? "" : undefined} aria-labelledby="list-title">
      <div className="rl-wrap">
        <Head id="list-title" className="rl-title" tabIndex={-1}>Everything in the shop</Head>
        {top && (
          <div className="rl-room">
            {onShop && (
              <button type="button" className="rs-btn rs-btn-ink" onClick={onShop}>
                Walk around the 3D shop
              </button>
            )}
            <MotionToggle variant="inline" className="rl-motion" />
          </div>
        )}
        <div className="rl-cols">
          <div>
            <h3 className="rl-sub">Albums</h3>
            <ul className="rl-albums">
              {albums.map((a) => {
                const s = albumSleeve(a, tracks);
                return (
                  <li key={a.id}>
                    <Link to={s.href} className="rl-cover" tabIndex={-1} aria-hidden>
                      <img {...coverImg(a.cover_art_url, "(max-width: 640px) 112px, 160px")} alt="" width={160} height={160} loading="lazy" />
                    </Link>
                    <div className="min-w-0">
                      <h4>
                        <Link to={s.href}>{a.title}</Link>
                      </h4>
                      <p>{[a.release_year, s.playable.length ? `${s.playable.length} tracks` : "Streaming soon"].join(", ")}</p>
                      {s.playable.length > 0 && (
                        <>
                          <div className="rl-do">
                            <PlayBtn track={s.playable[0]} queue={s.playable} />
                            {s.priceCents > 0 && <BuyButton itemType="album" itemId={a.id} title={a.title} priceCents={s.priceCents} className="rl-buy" />}
                          </div>
                          <details>
                            <summary>Track list</summary>
                            <ol>
                              {s.playable.map((t) => (
                                <li key={t.id}>
                                  <PlayBtn track={t} queue={s.playable} />
                                  <Link to={`/track/${t.slug}`}>{t.title}</Link>
                                  <span>{fmtDuration(t.duration)}</span>
                                </li>
                              ))}
                            </ol>
                          </details>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <h3 className="rl-sub">Singles</h3>
            {sections.map(({ label, name, sleeves }) => (
              <div key={label} className="rl-year">
                {/\d/.test(label) && <h4><span aria-hidden>{label}</span><span className="sr-only">{name}</span></h4>}
                <ul>
                  {sleeves.map((s) => (
                    <li key={s.id}>
                      <img {...coverImg(s.cover, "56px")} alt="" width={56} height={56} loading="lazy" />
                      <div className="min-w-0">
                        <Link to={s.href}>{s.title}</Link>
                        <p>{label === String(s.year) ? s.credit : [s.credit, s.year].filter(Boolean).join(", ")}</p>
                      </div>
                      <PlayBtn track={s.tracks[0]} queue={queue} />
                      {s.playable.length > 0 && s.priceCents > 0 && <BuyButton itemType="track" itemId={s.id} title={s.title} priceCents={s.priceCents} albumId={s.track?.album_id} className="rl-buy" />}
                      {s.freeHref && <Link to={s.freeHref} className="rl-buy inline-flex items-center">Free MP3</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

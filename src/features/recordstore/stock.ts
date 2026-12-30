import type { Album, Track } from "@/stores/playerStore";
import { credit } from "@/components/music/catalog";
import { archiveSingles, type ArchiveSingle } from "@/content/discography";
import { FREE_RELEASE, isFreeDownloadSlug } from "@/features/free-download/release";

/** One record in the shop: an album LP or a single, with everything its sleeve needs to say. */
export interface Sleeve {
  id: string;
  kind: "album" | "single";
  title: string;
  slug: string;
  year: number | null;
  credit: string;
  cover: string | null;
  href: string;
  priceCents: number;
  /** set when the record is given away as an MP3 by email instead of sold: where to sign up */
  freeHref?: string;
  /** album tracks in order; for a single, just itself */
  tracks: Track[];
  /** what the turntable can play */
  playable: Track[];
  album?: Album;
  track?: Track;
  /** who put it out, from the Discography */
  label?: string;
  /** said on the card when the record plays something other than its own single */
  note?: string;
}

/** `label` is written on the divider, `name` is how the page says it */
export type Card = { type: "divider"; label: string; name: string; key: string } | { type: "sleeve"; sleeve: Sleeve; key: string };

export const albumSleeve = (album: Album, all: Track[]): Sleeve => {
  const tracks = all.filter((t) => t.album_id === album.id).sort((a, b) => (a.track_number ?? 99) - (b.track_number ?? 99));
  return {
    id: album.id,
    kind: "album",
    title: album.title,
    slug: album.slug,
    year: album.release_year,
    credit: album.artist,
    cover: album.cover_art_url,
    href: `/albums/${album.slug}`,
    priceCents: album.price_cents ?? 0,
    tracks,
    playable: tracks.filter((t) => t.audio_url),
    album,
  };
};

export const singleSleeve = (track: Track): Sleeve => ({
  id: track.id,
  kind: "single",
  title: track.title,
  slug: track.slug,
  year: track.release_year,
  credit: credit(track),
  cover: track.cover_art_url,
  href: `/track/${track.slug}`,
  priceCents: isFreeDownloadSlug(track.slug) ? 0 : track.price_cents ?? 0,
  ...(isFreeDownloadSlug(track.slug) ? { freeHref: FREE_RELEASE.href } : {}),
  tracks: [track],
  playable: track.audio_url ? [track] : [],
  track,
});

const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
const house = (a: string) => a.replace(/\bMr\.? Cap\b/gi, "Mr. CAP").replace(" feat. ", " ft. ").replace(/ \/ /g, ", ");

/**
 * Singles from the Discography that the streaming catalog doesn't carry as singles. A song that is
 * on an album plays from there; one that isn't on the site at all still gets its place in the crate.
 */
export function archiveSleeves(albums: Album[], tracks: Track[], singles: { year: string; tracks: ArchiveSingle[] }[] = archiveSingles): Sleeve[] {
  const out: Sleeve[] = [];
  for (const { year, tracks: list } of singles) {
    for (const s of list) {
      const same = tracks.filter((t) => (s.slug ? t.slug === s.slug : plain(t.title) === plain(s.title)));
      if (same.some((t) => !t.album_id)) continue; // already in the crate
      const cover = s.cover ?? null, print = { title: s.title, credit: house(s.artist), year: Number(year), label: s.label };
      const on = same[0], album = on && albums.find((a) => a.id === on.album_id);
      if (on) {
        out.push({ ...singleSleeve(on), ...print, cover: cover ?? on.cover_art_url, note: album && `Plays from the album ${album.title}.` });
        continue;
      }
      const id = `archive-${plain(s.title)}`;
      const track: Track = {
        id, title: s.title, slug: "", artist: print.credit, album_id: null, track_number: null, duration: 0, audio_url: s.audio ?? null, cover_art_url: cover,
        explicit: false, release_year: print.year, credits: null, featured_artists: null, is_public: true, play_count: 0, requires_nft: false, spotify_url: null, free: true,
      };
      out.push({ id, kind: "single", slug: "", ...print, cover, href: "/mr-cap-discography", priceCents: 0, tracks: [track], playable: s.audio ? [track] : [] });
    }
  }
  return out;
}

export interface Section {
  label: string;
  name: string;
  sleeves: Sleeve[];
}

/** Every single, newest first: a section per year since 2020, and one per decade before that. */
export function singleSections(albums: Album[], tracks: Track[]): Section[] {
  const all = [...tracks.filter((t) => !t.album_id).map(singleSleeve), ...archiveSleeves(albums, tracks)];
  const groups = new Map<number, Sleeve[]>();
  for (const s of all.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))) {
    const y = s.year ?? 0, k = y >= 2020 ? y : Math.floor(y / 10) * 10;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.values()].map((sleeves) => {
    const to = sleeves[0].year, from = sleeves[sleeves.length - 1].year;
    if (!to || !from) return { label: "SINGLES", name: "Singles", sleeves };
    if (from === to) return { label: String(to), name: `${to} singles`, sleeves };
    return { label: `${from}-${String(to).slice(2)}`, name: `Singles, ${from} to ${to}`, sleeves };
  });
}

/** The front crate: albums behind their divider, then every single behind the years it came out. */
export function buildCrate(albums: Album[], tracks: Track[]): Card[] {
  const cards: Card[] = [];
  if (albums.length) {
    cards.push({ type: "divider", label: "ALBUMS", name: "Albums", key: "d-albums" });
    for (const a of albums) cards.push({ type: "sleeve", sleeve: albumSleeve(a, tracks), key: a.id });
  }
  for (const { label, name, sleeves } of singleSections(albums, tracks)) {
    cards.push({ type: "divider", label, name, key: `d-${label}` });
    for (const s of sleeves) cards.push({ type: "sleeve", sleeve: s, key: s.id });
  }
  return cards;
}

/** The CD rack holds the albums from the CD years. */
export const cdAlbums = (albums: Album[], tracks: Track[]): Sleeve[] =>
  albums
    .filter((a) => a.release_year < 2010)
    .sort((a, b) => a.release_year - b.release_year)
    .slice(0, 2)
    .map((a) => albumSleeve(a, tracks));

/** Index of the first record at or after `i`, so a tap on a divider lands on music. */
export function nextSleeve(cards: Card[], i: number): number {
  for (let k = Math.max(0, i); k < cards.length; k++) if (cards[k].type === "sleeve") return k;
  for (let k = cards.length - 1; k >= 0; k--) if (cards[k].type === "sleeve") return k;
  return 0;
}

export const priceLabel = (cents: number) => (cents > 0 ? `$${(cents / 100).toFixed(2)}` : "");

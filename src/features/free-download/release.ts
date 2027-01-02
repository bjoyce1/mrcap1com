/**
 * Bet On Her is given away as an MP3 by email instead of sold. Everything a page needs to say
 * about that offer lives here, so the track pages, the player and the record store agree.
 */
export const FREE_RELEASE = {
  slug: "bet-on-her",
  title: "Bet On Her",
  artist: "Mr. CAP ft. Billy Cook",
  isrc: "QT6WA2645453",
  cover: "/images/covers/bet-on-her.jpg",
  /** the signup card on the release page */
  href: "/bet-on-her#free-download",
  downloadPage: "/bet-on-her/download",
  credits: [
    { role: "Producer", name: "Patrick “P-Rod” Rodriguez" },
    { role: "Label", name: "Power Camp" },
    { role: "Production Company", name: "Ciddy Boi Music" },
    { role: "Distributor", name: "Cap Distribution" },
  ],
  /** The original Sunshade + Bet On Her collectible on OpenSea. A plain link: no wallet is needed to look. */
  nftUrl:
    "https://opensea.io/item/ethereum/0x495f947276749ce646f68ac8c248420045cb7b5e/111525374491507330879718694062290749651333153209192724132274812144842719625316",
} as const;

export const isFreeDownloadSlug = (slug?: string | null) => slug === FREE_RELEASE.slug;

/** What a page needs to show a free MP3 offer, whichever release it is for. */
export interface FreeOffer {
  slug: string;
  title: string;
  artist: string;
  cover: string | null;
  /** the signup card on the release page */
  href: string;
  /** where the emailed link lands */
  downloadPage: string;
  /** the release page itself */
  page: string;
  /** size of the MP3 in bytes, when the catalog says */
  bytes?: number;
}

/** The catalog columns that decide whether a single is given away by email. */
export interface FreeMp3Fields {
  slug: string;
  title: string;
  artist: string;
  featured_artists?: string | null;
  cover_art_url?: string | null;
  album_id?: string | null;
  isrc?: string | null;
  is_public?: boolean;
  requires_nft?: boolean;
  price_cents?: number;
  free_mp3_sha256?: string | null;
  free_mp3_bytes?: number | null;
}

const SLUG = /^[a-z0-9-]{1,80}$/;
const ISRC = /^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/;
const SHA256 = /^[0-9a-f]{64}$/;

/**
 * A catalog single the owner opted in to a free MP3 by email: standalone, public, priced at zero,
 * not NFT gated, with a real ISRC and the approved file's fingerprint and size. This only decides
 * what the page shows; the server makes the same check again before it emails or serves anything.
 */
export function catalogOffer(track?: FreeMp3Fields | null): FreeOffer | null {
  if (!track || !SLUG.test(track.slug ?? "") || isFreeDownloadSlug(track.slug)) return null;
  if (track.is_public === false || track.requires_nft === true) return null;
  if (track.album_id != null || track.price_cents !== 0) return null;
  if (!ISRC.test(track.isrc ?? "") || !SHA256.test(track.free_mp3_sha256 ?? "")) return null;
  if (!Number.isInteger(track.free_mp3_bytes) || (track.free_mp3_bytes as number) <= 0) return null;
  return {
    slug: track.slug,
    title: track.title,
    artist: track.featured_artists ? `${track.artist} ft. ${track.featured_artists}` : track.artist,
    cover: track.cover_art_url ?? null,
    href: `/track/${track.slug}#free-download`,
    downloadPage: `/track/${track.slug}/download`,
    page: `/track/${track.slug}`,
    bytes: track.free_mp3_bytes as number,
  };
}

export const BET_ON_HER_OFFER: FreeOffer = {
  slug: FREE_RELEASE.slug,
  title: FREE_RELEASE.title,
  artist: FREE_RELEASE.artist,
  cover: FREE_RELEASE.cover,
  href: FREE_RELEASE.href,
  downloadPage: FREE_RELEASE.downloadPage,
  page: "/bet-on-her",
};

/** The free MP3 offer for a song, if it has one: Bet On Her's own, or a catalog single's. */
export const freeOffer = (track?: FreeMp3Fields | null): FreeOffer | null =>
  track && isFreeDownloadSlug(track.slug) ? BET_ON_HER_OFFER : catalogOffer(track);

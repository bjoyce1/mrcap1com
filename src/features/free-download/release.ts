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
    { role: "Production Company", name: "City Boy Records" },
    { role: "Distributor", name: "Cap Distribution" },
  ],
  /** The original Sunshade + Bet On Her collectible on OpenSea. A plain link: no wallet is needed to look. */
  nftUrl:
    "https://opensea.io/item/ethereum/0x495f947276749ce646f68ac8c248420045cb7b5e/111525374491507330879718694062290749651333153209192724132274812144842719625316",
} as const;

export const isFreeDownloadSlug = (slug?: string | null) => slug === FREE_RELEASE.slug;

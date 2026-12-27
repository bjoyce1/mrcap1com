import { FEATURED_SONG } from "@/content/pressKit";

/** Right-sized copies of the sleeves that only the Discography knows about, same shape as COVER_MANIFEST. */
export const ARCHIVE_COVERS: Record<string, { base: string; widths: number[] }> = {
  [FEATURED_SONG.cover]: { base: "/images/covers/opt/cap-international", widths: [480, 960] },
  "/images/covers/betn-on-me.webp": { base: "/images/covers/opt/betn-on-me", widths: [480, 960] },
  "/images/covers/where-the-bag-at.webp": { base: "/images/covers/opt/where-the-bag-at", widths: [480, 640] },
  "/images/recordstore/sleeves/no-more-bloodshed.webp": { base: "/images/recordstore/sleeves/no-more-bloodshed", widths: [480, 960] },
  "/images/recordstore/sleeves/capism.webp": { base: "/images/recordstore/sleeves/capism", widths: [480, 960] },
  "/images/recordstore/sleeves/i-aint-fn-with-you-devils.webp": { base: "/images/recordstore/sleeves/i-aint-fn-with-you-devils", widths: [480, 960] },
  "/images/recordstore/sleeves/2-minute-flow.webp": { base: "/images/recordstore/sleeves/2-minute-flow", widths: [480, 960] },
  "/images/recordstore/sleeves/live-my-life.webp": { base: "/images/recordstore/sleeves/live-my-life", widths: [480, 960] },
  "/images/recordstore/sleeves/pyrex.webp": { base: "/images/recordstore/sleeves/pyrex", widths: [480, 960] },
};

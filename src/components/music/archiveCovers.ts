import { FEATURED_SONG } from "@/content/pressKit";
import handsOnRemixCover from "@/assets/hands-on-remix-cover.jpg.asset.json";

/** Right-sized copies of the covers that only the Discography knows about, same shape as COVER_MANIFEST. */
export const ARCHIVE_COVERS: Record<string, { base: string; widths: number[] }> = {
  [handsOnRemixCover.url]: { base: "/images/covers/opt/hands-on-remix", widths: [480, 960] },
  [FEATURED_SONG.cover]: { base: "/images/covers/opt/cap-international", widths: [480, 960] },
  "/images/covers/betn-on-me.webp": { base: "/images/covers/opt/betn-on-me", widths: [480, 960] },
  "/images/covers/where-the-bag-at.webp": { base: "/images/covers/opt/where-the-bag-at", widths: [480, 640] },
  "/images/covers/no-more-bloodshed.jpg": { base: "/images/covers/opt/no-more-bloodshed", widths: [480, 600] },
  "/images/covers/capism.jpg": { base: "/images/covers/opt/capism", widths: [480, 960] },
  "/images/covers/i-aint-fn-with-you-devils.jpg": { base: "/images/covers/opt/i-aint-fn-with-you-devils", widths: [480, 960] },
  "/images/covers/2-minute-flow.jpg": { base: "/images/covers/opt/2-minute-flow", widths: [480, 960] },
  "/images/covers/live-my-life.jpg": { base: "/images/covers/opt/live-my-life", widths: [480, 960] },
  "/images/covers/pyrex.jpg": { base: "/images/covers/opt/pyrex", widths: [480, 960] },
};

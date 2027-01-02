/**
 * Every URL the build writes an HTML file for, with its SEO entry. Static routes and
 * their aliases come from routes.ts; data pages come from the repo's content files and
 * the catalog (live from Supabase/Sanity at build time, or the committed snapshot).
 */
import { blogPosts } from "../data/blogPosts";
import { allCities } from "../data/cities";
import { selfLove2024 } from "../data/selfLove2024";
import { pressPageData } from "../content/press";
import { ALIASES, ROUTES, routeSeo } from "./routes";
import { catalogOffer, type FreeMp3Fields } from "../features/free-download/release";
import { fitTitle, noDashes } from "./text";
import {
  type AlbumLike,
  type BlogPostLike,
  type PressEntryLike,
  type TrackLike,
  albumPath,
  albumSeo,
  blogListLd,
  blogPostSeo,
  musicPlaylistLd,
  pressListLd,
  pressPostSeo,
  selfLoveStorySeo,
  trackPath,
  trackSeo,
} from "./builders";
import type { JsonLdNode, SeoEntry, SeoLink } from "./types";
import { contentPath, contentSeo, isPublished, type MarketingContent } from "../features/legends-marketing/content";
import { ARTISTS } from "../features/legends/config";

export interface Catalog {
  tracks?: (TrackLike & { id?: string })[] | null;
  albums?: (AlbumLike & { id?: string })[] | null;
  blogPosts?: Record<string, unknown>[] | null;
  pressEntries?: Record<string, unknown>[] | null;
  legendsContent?: MarketingContent[] | null;
}

export interface PageSpec {
  /** where the file is served, e.g. "/music" -> music/index.html; "/" is the root index.html */
  path: string;
  entry: SeoEntry;
  extraJsonLd?: JsonLdNode[];
}

const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Sanity posts win over the repo's fallback copies, the same way the app chooses. */
function blogSource(catalog: Catalog): BlogPostLike[] {
  // shape of the Sanity blog-posts template (see supabase/functions/sanity-query)
  const sanity = (catalog.blogPosts ?? []) as { slug?: string | { current?: string }; title?: string; excerpt?: string; category?: string; publishedAt?: string; author?: string; tags?: string[] }[];
  if (sanity.length) {
    return sanity.map((s) => ({
      slug: (typeof s.slug === "string" ? s.slug : s.slug?.current) ?? "",
      title: s.title ?? "",
      excerpt: s.excerpt ?? "",
      category: s.category,
      date: (s.publishedAt ?? "").slice(0, 10),
      author: s.author,
      tags: s.tags,
    })).filter((p) => p.slug && p.title);
  }
  return blogPosts;
}

function pressSource(catalog: Catalog): PressEntryLike[] {
  const sanity = (catalog.pressEntries ?? []) as (Omit<PressEntryLike, "slug"> & { slug?: string })[];
  const list = sanity.length ? sanity.map((e) => ({ ...e, slug: slugify(e.title) })) : pressPageData.timeline.map((e) => ({ ...e, slug: e.slug || slugify(e.title) }));
  return list as PressEntryLike[];
}

export function collectPages(catalog: Catalog = {}): PageSpec[] {
  const pages: PageSpec[] = [];
  const tracks = catalog.tracks ?? [];
  const albums = catalog.albums ?? [];
  const blog = blogSource(catalog);
  const press = pressSource(catalog);

  const extraFor = (path: string): JsonLdNode[] | undefined => {
    if (path === "/music" && tracks.length) return [musicPlaylistLd(tracks)];
    if (path === "/blog" && blog.length) return [blogListLd(blog)];
    if (path === "/press" && press.length) return [pressListLd(press)];
    return undefined;
  };

  for (const entry of ROUTES) pages.push({ path: entry.path, entry, extraJsonLd: extraFor(entry.path) });
  // Private auth shells contain no release content and are never sitemap entries.
  for (const path of ["/greatday-preview", "/admin/greatday"]) pages.push({ path, entry: {
    path, title: "Private review | Mr. CAP", description: "Administrator access is required for this private Mr. CAP review. This restricted page offers no public release, audio, purchases or newsletter registration.",
    h1: "Private review", summary: ["Administrator access required.", "This page is not available for public browsing."], noIndex: true,
  } });
  // Where an emailed free MP3 link lands: private to the recipient, a noindex shell, never a sitemap entry.
  pages.push({ path: "/bet-on-her/download", entry: {
    path: "/bet-on-her/download", title: "Download Bet On Her | Mr. CAP",
    description: "Private download page for the free MP3 of Bet On Her by Mr. CAP featuring Billy Cook. Open the link from your email, or ask for one on the Bet On Her page.",
    h1: "Download Bet On Her", summary: ["This page opens from the private link in your email.", "Ask for the free MP3 on the Bet On Her page."],
    links: [{href: "/bet-on-her", label: "Bet On Her"}], noIndex: true,
  } });
  // Demo-only card storefront preview: a noindex shell, never a sitemap entry.
  pages.push({ path: "/nft/spc-legends", entry: {
    path: "/nft/spc-legends", title: "SPC Legends Series 01 Cards Preview | Mr. CAP",
    description: "Private preview of the SPC Legends Series 01 digital trading card storefront. Demo data only: no wallet, payment, mint, delivery or real inventory here.",
    h1: "SPC Legends Series 01 preview", summary: ["This is a demo preview of a trading card storefront.", "Nothing is for sale here and no purchase can be made."],
    links: [{href: "/nft", label: "NFT Gallery"}], noIndex: true,
  } });
  // Base Sepolia test page: preview and local hosts only. On the live site this is a noindex shell that leads back to the demo.
  pages.push({ path: "/nft/spc-legends/testnet", entry: {
    path: "/nft/spc-legends/testnet", title: "SPC Legends Series 01 Test Page | Mr. CAP",
    description: "Private test page for the SPC Legends Series 01 trading card preview. It is not available on the public site and nothing is for sale or minted here.",
    h1: "SPC Legends Series 01 test page", summary: ["This private test page is not available on the public site.", "Nothing is for sale here and no purchase can be made."],
    links: [{href: "/nft/spc-legends", label: "Series 01 preview"}], noIndex: true,
  } });
  for (const [alias, target] of Object.entries(ALIASES)) pages.push({ path: alias, entry: routeSeo(target), extraJsonLd: extraFor(target) });

  // the city pages were one template with the name swapped; each old URL now serves the live page
  for (const city of allCities) pages.push({ path: `/city/${city.slug}`, entry: routeSeo("/live") });
  for (const story of selfLove2024) pages.push({ path: `/self-love/${story.year}/${story.slug}`, entry: selfLoveStorySeo(story) });
  for (const post of blog) pages.push({ path: `/blog/${post.slug}`, entry: blogPostSeo(post) });
  for (const entry of press) pages.push({ path: `/press/${entry.slug}`, entry: pressPostSeo(entry) });
  for (const row of catalog.legendsContent ?? []) {
    if (isPublished(row)) pages.push({path: contentPath(row), entry: contentSeo(row)});
  }

  const albumById = new Map(albums.filter((a) => a.id).map((a) => [a.id as string, a]));
  for (const album of albums) {
    const entry = albumSeo(album, tracks.filter((t) => t.album_id && t.album_id === album.id));
    pages.push({ path: albumPath(album.slug), entry });
    pages.push({ path: `/album/${album.slug}`, entry }); // alias, same canonical
    // the vinyl page folded into its album page
    if (album.slug === "the-art-of-ism") for (const old of ["/vinyl", "/art-of-ism-vinyl"]) pages.push({ path: old, entry });
  }
  for (const track of tracks) {
    const entry = trackSeo(track, track.album_id ? albumById.get(track.album_id) : null);
    pages.push({ path: trackPath(track.slug), entry });
    pages.push({ path: `/track/${track.slug}`, entry }); // alias, same canonical
    // Where an emailed free MP3 link lands for a catalog single: a noindex shell, never a sitemap entry.
    const offer = catalogOffer(track as FreeMp3Fields);
    if (offer) pages.push({ path: offer.downloadPage, entry: {
      path: offer.downloadPage, title: fitTitle(`Download ${offer.title}`, "Mr. CAP"),
      description: "Private download page for a free MP3 from Mr. CAP. Open the link from your email, or ask for one on the song's page. Links expire for your protection.",
      h1: noDashes(`Download ${offer.title}`), summary: ["This page opens from the private link in your email.", "Ask for the free MP3 on the song's page."],
      links: [{ href: trackPath(track.slug), label: noDashes(offer.title) }], noIndex: true,
    } });
  }

  // Unapproved editorial URLs serve only generic noindex shells, never draft text.
  // Published entries already added above take precedence over these shells.
  const editorialShells = [
    ...ARTISTS.map((artist) => `/legends/artists/${artist.id}`),
    ...["behind-spc-legends", "houston-southern-hip-hop", "independent-houston-music",
      "meet-spc-legends-artists", "music-to-gaming", "preserving-houston-history",
      "south-park-coalition-legacy", "south-park-cultural-influence", "story-behind-713mixhouse",
      "story-behind-spc-legends", "technology-independent-hip-hop", "underground-houston-rap",
    ].map((slug) => `/legends/news/${slug}`),
  ];
  for (const path of editorialShells) pages.push({path, entry: {
    path, title: "Content unavailable | SPC Legends",
    description: "This SPC Legends profile or article is not available for public reading. Return to the artist directory, explore approved stories or play the Houston game.",
    h1: "Not available for public reading.",
    summary: ["This page is not published.", "Explore the approved artist directory and existing music archive."],
    links: [{href: "/legends/artists", label: "Artist directory"}], noIndex: true,
  }});

  // one file per path; the first definition wins (static routes beat data pages)
  const seen = new Set<string>();
  const unique = pages.filter((p) => (seen.has(p.path) ? false : (seen.add(p.path), true)));
  return crossLink(unique, { tracks, albums, blog, press });
}

interface LinkSources {
  tracks: (TrackLike & { id?: string })[];
  albums: (AlbumLike & { id?: string })[];
  blog: BlogPostLike[];
  press: PressEntryLike[];
}

/** Section pages that list every indexable page under their own path. */
const SECTION_HUBS = ["/legends", "/self-love", "/press", "/blog"];
/** Standalone pages that only the home page links to. */
const HOME_EXTRAS: SeoLink[] = [
  { href: "/bet-on-her", label: "Bet On Her" },
  { href: "/links", label: "Every Mr. CAP link" },
  { href: "/legends", label: "SPC Legends, the game" },
];

/** Up to `count` items nearest to position `i` in a list, never `i` itself, so each item gets its own neighbors. */
function around<T>(list: T[], i: number, count: number): T[] {
  const out: T[] = [];
  for (let step = 1; out.length < count && step < list.length; step++) {
    for (const j of [i + step, i - step]) if (j >= 0 && j < list.length && out.length < count) out.push(list[j]);
  }
  return out;
}

/**
 * Links every indexable page to its neighbors in the crawlable HTML. Hub pages list all of
 * their children, and each song, album, post, press story and Legends profile links to its
 * album and the pages next to it. Without this, about 90 pages were reachable only through
 * the sitemap, and Google left most of them "discovered, currently not indexed".
 */
export function crossLink(pages: PageSpec[], src: LinkSources): PageSpec[] {
  const tracks = src.tracks.filter((t) => t.slug && t.title);
  const albums = src.albums.filter((a) => a.slug && a.title);
  const trackLink = (t: TrackLike): SeoLink => ({ href: trackPath(t.slug), label: `"${t.title}", the song` });
  const albumLink = (a: AlbumLike): SeoLink => ({ href: albumPath(a.slug), label: `${a.title}, the album` });
  const postLink = (p: BlogPostLike): SeoLink => ({ href: `/blog/${p.slug}`, label: p.title });
  const pressLink = (p: PressEntryLike): SeoLink => ({ href: `/press/${p.slug}`, label: p.title });
  const indexable = pages.filter((p) => !p.entry.noIndex && p.entry.path === p.path);
  const pageLink = (p: PageSpec): SeoLink => ({ href: p.path, label: p.entry.h1 });
  const under = (hub: string) => indexable.filter((p) => p.path.startsWith(`${hub}/`));
  const legends = under("/legends").filter((p) => p.path.startsWith("/legends/artists/") || p.path.startsWith("/legends/news/"));

  const related = (path: string): SeoLink[] => {
    switch (path) {
      case "/": return [...albums.map(albumLink), ...tracks.slice(0, 8).map(trackLink), ...src.blog.slice(0, 4).map(postLink), ...HOME_EXTRAS];
      case "/music":
      case "/mr-cap-discography": return [...albums.map(albumLink), ...tracks.map(trackLink)];
      case "/blog": return [...src.blog.map(postLink), ...under("/blog").map(pageLink)];
      case "/press": return [...src.press.map(pressLink), ...under("/press").map(pageLink)];
      case "/legends/artists": return under("/legends/artists").map(pageLink);
      case "/legends/news": return under("/legends/news").map(pageLink);
    }
    if (SECTION_HUBS.includes(path)) return under(path).map(pageLink);
    const ti = tracks.findIndex((t) => trackPath(t.slug) === path);
    if (ti >= 0) {
      const t = tracks[ti];
      const album = albums.find((a) => a.id && a.id === t.album_id);
      const sameAlbum = t.album_id ? tracks.filter((x) => x !== t && x.album_id === t.album_id) : [];
      const pick = [...sameAlbum.slice(0, 5), ...around(tracks, ti, 6)].filter((x, k, all) => all.indexOf(x) === k).slice(0, 6);
      return [...(album ? [albumLink(album)] : []), ...pick.map(trackLink)];
    }
    const ai = albums.findIndex((a) => albumPath(a.slug) === path);
    if (ai >= 0) {
      const a = albums[ai];
      return [...tracks.filter((t) => a.id && t.album_id === a.id).map(trackLink), ...around(albums, ai, 4).map(albumLink)];
    }
    const bi = src.blog.findIndex((p) => `/blog/${p.slug}` === path);
    if (bi >= 0) return [...around(src.blog, bi, 5).map(postLink), { href: "/music", label: "Stream the music" }];
    const pi = src.press.findIndex((p) => `/press/${p.slug}` === path);
    if (pi >= 0) return [...around(src.press, pi, 5).map(pressLink), { href: "/who-is-mr-cap", label: "Who is Mr. CAP?" }];
    const li = legends.findIndex((p) => p.path === path);
    if (li >= 0) return [...around(legends, li, 6).map(pageLink), { href: "/legends/artists", label: "All the Legends" }, { href: "/legends", label: "Play SPC Legends" }];
    return [];
  };

  return pages.map((p) => {
    if (p.entry.noIndex) return p;
    const extra = related(p.entry.path);
    if (!extra.length) return p;
    const have = new Set([p.entry.path, ...(p.entry.links ?? []).map((l) => l.href)]);
    const add = extra.filter((l) => !have.has(l.href) && (have.add(l.href), true));
    return add.length ? { ...p, entry: { ...p.entry, links: [...(p.entry.links ?? []), ...add] } } : p;
  });
}


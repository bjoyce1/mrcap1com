// Free release downloads by email: the rules, kept apart from the database, mail and storage
// so they can be tested with stand-ins. Nothing in here logs or returns an email address.

export interface Release {
  slug: string;
  title: string;
  artist: string;
  /** private bucket and object holding the approved file */
  bucket: string;
  objectPath: string;
  /** the approved file, byte for byte */
  bytes: number;
  sha256: string;
  /** name the fan's browser saves it under */
  filename: string;
  template: string;
  /** page on the site that turns an emailed link into a download */
  pagePath: string;
  /**
   * Set on releases read from the music catalog: the stored file's SHA-256 is checked as well as
   * its size before any email or download, and the email names the song from the catalog row.
   */
  catalog?: boolean;
}

export const RELEASES: Record<string, Release> = {
  "bet-on-her": {
    slug: "bet-on-her",
    title: "Bet On Her",
    artist: "Mr. CAP ft. Billy Cook",
    bucket: "release-downloads",
    objectPath: "bet-on-her/Bet-On-Her.mp3",
    bytes: 10591357,
    sha256: "2d0498b297fafc91a36ef05384746cd9f5a5ac466a89a9c8886c664887149ba4",
    filename: "Mr. CAP ft. Billy Cook - Bet On Her.mp3",
    template: "bet-on-her-download",
    pagePath: "/bet-on-her/download",
  },
};

/** The private bucket every free MP3 lives in. */
export const FREE_MP3_BUCKET = "release-downloads";
/** The email every catalog single shares; it is filled in with the song's own title, artist and link. */
export const CATALOG_TEMPLATE = "free-mp3-download";

/** Bet On Her and any other release with a fixed entry, never an inherited object property. */
const isFixed = (slug: string) => Object.prototype.hasOwnProperty.call(RELEASES, slug);

const SLUG = /^[a-z0-9-]{1,80}$/;
const ISRC = /^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/;
const SHA256 = /^[0-9a-f]{64}$/;

/** The columns of a catalog song that decide whether it is given away, read on the server only. */
export interface TrackRow {
  slug: string;
  title: string;
  artist: string;
  featured_artists: string | null;
  isrc: string | null;
  album_id: string | null;
  is_public: boolean;
  requires_nft: boolean;
  price_cents: number;
  free_mp3_sha256: string | null;
  free_mp3_bytes: number | null;
}

/** Where a catalog single's approved MP3 must sit in the private bucket: <slug>/<ISRC>.mp3. */
export const catalogObjectPath = (slug: string, isrc: string) => `${slug}/${isrc}.mp3`;

const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const fileName = (s: string) => clean(s.replace(/[\\/:*?"<>|]+/g, " "), 150) || "download";

/**
 * A song from the catalog is given away only when the owner opted it in and it is a public,
 * standalone, zero-priced single with a real ISRC. Anything else is not a release at all.
 * `staged` lets the owner's own check look at a song before it is made public.
 */
export function catalogRelease(row: TrackRow | null | undefined, opts: { staged?: boolean } = {}): Release | null {
  if (!row) return null;
  if (typeof row.slug !== "string" || !SLUG.test(row.slug) || isFixed(row.slug)) return null;
  if (row.is_public !== true && !opts.staged) return null;
  if (row.album_id !== null || row.requires_nft !== false || row.price_cents !== 0) return null;
  if (typeof row.isrc !== "string" || !ISRC.test(row.isrc)) return null;
  if (typeof row.free_mp3_sha256 !== "string" || !SHA256.test(row.free_mp3_sha256)) return null;
  if (!Number.isInteger(row.free_mp3_bytes) || (row.free_mp3_bytes as number) <= 0) return null;
  const title = clean(String(row.title ?? ""), 200);
  const lead = clean(String(row.artist ?? ""), 200);
  if (!title || !lead) return null;
  const featured = clean(String(row.featured_artists ?? ""), 200);
  const artist = featured ? `${lead} ft. ${featured}` : lead;
  return {
    slug: row.slug,
    title,
    artist,
    bucket: FREE_MP3_BUCKET,
    objectPath: catalogObjectPath(row.slug, row.isrc),
    bytes: row.free_mp3_bytes as number,
    sha256: row.free_mp3_sha256,
    filename: `${fileName(`${artist} - ${title}`)}.mp3`,
    template: CATALOG_TEMPLATE,
    pagePath: `/track/${row.slug}/download`,
    catalog: true,
  };
}

export interface Tracks {
  /** the catalog row for a slug, read with the server's own access, or null */
  bySlug(slug: string): Promise<TrackRow | null>;
}

/** Bet On Her keeps its fixed entry; every other slug must be an opted-in single in the catalog. */
export async function findRelease(slug: unknown, deps: { tracks?: Tracks }, opts: { staged?: boolean } = {}): Promise<Release | null> {
  if (typeof slug !== "string" || !SLUG.test(slug)) return null;
  if (isFixed(slug)) return RELEASES[slug];
  if (!deps.tracks) return null;
  return catalogRelease(await deps.tracks.bySlug(slug), opts);
}

export const LINK_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_DOWNLOADS_PER_LINK = 5;
/** One email per address inside this window; a repeat request gets the same answer and no second email. */
export const RESEND_COOLDOWN_MS = 10 * 60 * 1000;
export const MAX_EMAILS_PER_DAY = 5;
export const SIGNED_URL_SECONDS = 120;

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (!EMAIL.test(email)) return null;
  if (email.split("@")[0].length > 64) return null;
  return email;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** 32 random bytes, URL safe. Only its SHA-256 is ever stored. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const PROJECT = "7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c";
const ALLOWED_ORIGINS = [
  /^https:\/\/(www\.)?mrcap1\.com$/,
  /^https:\/\/mrcap1com\.lovable\.app$/,
  new RegExp(`^https://id-preview(-\\d+)?--${PROJECT}\\.lovable\\.app$`),
  new RegExp(`^https://${PROJECT}(-[a-z0-9-]+)?\\.lovableproject\\.com$`),
];
export const DEFAULT_ORIGIN = "https://mrcap1.com";

/** The emailed link only ever points at this site: an unknown caller origin falls back to the live domain. */
export function siteOrigin(originHeader: string | null | undefined): string {
  const origin = (originHeader ?? "").trim().replace(/\/+$/, "");
  return ALLOWED_ORIGINS.some((re) => re.test(origin)) ? origin : DEFAULT_ORIGIN;
}

/** The token rides in the fragment, which browsers never send to a server or pass on as a referrer. */
export const downloadPageUrl = (origin: string, release: Release, token: string) => `${origin}${release.pagePath}#t=${token}`;

export interface RequestRow { id: string; marketing_consent: boolean }
export interface LinkRow { id: string; release_slug: string; expires_at: string; download_count: number }

export interface Store {
  getRequest(slug: string, email: string): Promise<RequestRow | null>;
  createRequest(slug: string, email: string): Promise<RequestRow>;
  /** Records the opt-in. Never called to withdraw it: an unticked box on a later request is not a withdrawal. */
  grantConsent(requestId: string, at: Date): Promise<void>;
  /** creation times of this request's links since `since`, newest first */
  linkTimesSince(requestId: string, since: Date): Promise<Date[]>;
  insertLink(requestId: string, tokenHash: string, expiresAt: Date): Promise<string>;
  deleteLink(linkId: string): Promise<void>;
  getLinkByHash(tokenHash: string): Promise<LinkRow | null>;
  /** Adds one download only if the count is still `seen`; false when another request got there first. */
  claimDownload(linkId: string, seen: number, at: Date): Promise<boolean>;
}

export type MailResult = "queued" | "suppressed" | "failed";
export interface Mailer {
  configured(): boolean;
  send(args: { template: string; to: string; idempotencyKey: string; data: Record<string, unknown> }): Promise<MailResult>;
}

export interface Files {
  /** size in bytes of the stored file, or null when it is missing */
  size(release: Release): Promise<number | null>;
  /** SHA-256 of the stored file, or null when it is missing */
  sha256(release: Release): Promise<string | null>;
  /** path and query of a short-lived signed URL, or null */
  sign(release: Release, seconds: number): Promise<string | null>;
}

export interface Deps { store: Store; mailer: Mailer; files: Files; now: () => Date; tracks?: Tracks }

/** The stored file is the approved one: the right size, and for catalog singles the right fingerprint too. */
export async function fileOk(release: Release, files: Files): Promise<boolean> {
  try {
    if ((await files.size(release)) !== release.bytes) return false;
    if (!release.catalog) return true;
    return (await files.sha256(release)) === release.sha256;
  } catch {
    return false;
  }
}

export interface Reply { status: number; body: Record<string, unknown> }
const reply = (status: number, body: Record<string, unknown>): Reply => ({ status, body });

export interface Readiness { ready: boolean; file: boolean; email: boolean }

/** Both the approved file and email sending must be in place, or the offer stays closed. */
export async function readiness(release: Release, deps: Pick<Deps, "mailer" | "files">): Promise<Readiness> {
  const file = await fileOk(release, deps.files);
  const email = deps.mailer.configured();
  return { ready: file && email, file, email };
}

export interface LinkRequest { slug: unknown; email: unknown; marketingConsent?: unknown; website?: unknown; origin?: string | null }

/**
 * A signup. The answer is the same whether the address is new, already signed up or just asked,
 * so nobody can use this form to learn who is on the list.
 */
export async function requestLink(input: LinkRequest, deps: Deps): Promise<Reply> {
  const release = await findRelease(input.slug, deps);
  if (!release) return reply(404, { error: "unknown_release" });
  const email = normalizeEmail(input.email);
  if (!email) return reply(400, { error: "invalid_email" });
  // A filled hidden field is a bot. It gets the usual answer and nothing else happens.
  if (typeof input.website === "string" && input.website.trim() !== "") return reply(200, { ok: true });

  const state = await readiness(release, deps);
  if (!state.ready) return reply(503, { error: "not_ready" });

  const now = deps.now();
  const request = (await deps.store.getRequest(release.slug, email)) ?? (await deps.store.createRequest(release.slug, email));
  if (input.marketingConsent === true && !request.marketing_consent) await deps.store.grantConsent(request.id, now);

  const recent = await deps.store.linkTimesSince(request.id, new Date(now.getTime() - DAY_MS));
  const last = recent[0];
  if ((last && now.getTime() - last.getTime() < RESEND_COOLDOWN_MS) || recent.length >= MAX_EMAILS_PER_DAY) {
    return reply(200, { ok: true });
  }

  const token = newToken();
  const linkId = await deps.store.insertLink(request.id, await sha256Hex(token), new Date(now.getTime() + LINK_TTL_MS));
  let result: MailResult = "failed";
  try {
    result = await deps.mailer.send({
      template: release.template,
      to: email,
      idempotencyKey: `release-download-${linkId}`,
      data: {
        downloadUrl: downloadPageUrl(siteOrigin(input.origin), release, token),
        hoursValid: LINK_TTL_MS / 3600000,
        // Catalog singles share one email, named from the catalog row and never from the request.
        ...(release.catalog ? { title: release.title, artist: release.artist } : {}),
      },
    });
  } catch {
    result = "failed";
  }
  if (result !== "queued") {
    // No email went out, so the link must not exist and must not count against the address.
    await deps.store.deleteLink(linkId);
    return result === "suppressed" ? reply(422, { error: "undeliverable" }) : reply(503, { error: "delivery_unavailable" });
  }
  return reply(200, { ok: true });
}

/** Turns an emailed token into a short-lived signed download for the private file. */
export async function redeem(input: { token: unknown }, deps: Deps): Promise<Reply> {
  if (typeof input.token !== "string" || !TOKEN.test(input.token)) return reply(404, { error: "invalid_link" });
  const link = await deps.store.getLinkByHash(await sha256Hex(input.token));
  if (!link) return reply(404, { error: "invalid_link" });
  // Looked up again on every use: a song that stops being eligible stops downloading.
  const release = await findRelease(link.release_slug, deps);
  if (!release) return reply(404, { error: "invalid_link" });
  const now = deps.now();
  if (new Date(link.expires_at).getTime() <= now.getTime()) return reply(410, { error: "expired", slug: release.slug });
  if (link.download_count >= MAX_DOWNLOADS_PER_LINK) return reply(429, { error: "limit_reached", slug: release.slug });
  if (!(await fileOk(release, deps.files))) return reply(503, { error: "not_ready" });
  if (!(await deps.store.claimDownload(link.id, link.download_count, now))) return reply(409, { error: "try_again" });
  const path = await deps.files.sign(release, SIGNED_URL_SECONDS);
  if (!path) return reply(503, { error: "not_ready" });
  return reply(200, { ok: true, path, filename: release.filename, expiresIn: SIGNED_URL_SECONDS, slug: release.slug });
}

import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_ORIGIN, LINK_TTL_MS, MAX_DOWNLOADS_PER_LINK, MAX_EMAILS_PER_DAY, RELEASES, RESEND_COOLDOWN_MS, SIGNED_URL_SECONDS,
  catalogRelease, findRelease, normalizeEmail, readiness, redeem, requestLink, sha256Hex, siteOrigin,
  type Deps, type MailResult, type Release, type TrackRow,
} from "../../../supabase/functions/_shared/release-download/core";
import { singleSleeve } from "@/features/recordstore/stock";
import { FREE_RELEASE, catalogOffer, freeOffer, isFreeDownloadSlug } from "./release";
import type { Track } from "@/stores/playerStore";

const release = RELEASES["bet-on-her"];

/** In-memory stand-ins: no database, no storage, and above all no real email. */
function world() {
  const requests: { id: string; slug: string; email: string; marketing_consent: boolean; consent_at: Date | null }[] = [];
  const links: { id: string; request_id: string; token_hash: string; expires_at: Date; download_count: number; created_at: Date }[] = [];
  const outbox: { template: string; to: string; idempotencyKey: string; data: Record<string, any> }[] = [];
  const state = {
    now: new Date("2026-12-30T12:00:00Z"), fileBytes: release.bytes as number | null, mailConfigured: true, mailResult: "queued" as MailResult, mailThrows: false, signed: 0,
    /** catalog rows by slug, and what sits in private storage by object path */
    tracks: {} as Record<string, TrackRow>, stored: {} as Record<string, { bytes: number; sha256: string }>, hashed: 0,
  };
  let n = 0;
  const deps: Deps = {
    now: () => state.now,
    store: {
      getRequest: async (slug, email) => requests.find((r) => r.slug === slug && r.email === email) ?? null,
      createRequest: async (slug, email) => {
        const row = { id: `req-${++n}`, slug, email, marketing_consent: false, consent_at: null };
        requests.push(row);
        return row;
      },
      grantConsent: async (id, at) => {
        const r = requests.find((x) => x.id === id)!;
        r.marketing_consent = true;
        r.consent_at = at;
      },
      linkTimesSince: async (id, since) => links.filter((l) => l.request_id === id && l.created_at >= since).map((l) => l.created_at).sort((a, b) => b.getTime() - a.getTime()),
      insertLink: async (request_id, token_hash, expires_at) => {
        const id = `link-${++n}`;
        links.push({ id, request_id, token_hash, expires_at, download_count: 0, created_at: state.now });
        return id;
      },
      deleteLink: async (id) => void links.splice(links.findIndex((l) => l.id === id), 1),
      getLinkByHash: async (hash) => {
        const l = links.find((x) => x.token_hash === hash);
        if (!l) return null;
        return { id: l.id, release_slug: requests.find((r) => r.id === l.request_id)!.slug, expires_at: l.expires_at.toISOString(), download_count: l.download_count };
      },
      claimDownload: async (id, seen) => {
        const l = links.find((x) => x.id === id)!;
        if (l.download_count !== seen) return false;
        l.download_count += 1;
        return true;
      },
    },
    mailer: {
      configured: () => state.mailConfigured,
      send: async (m) => {
        if (state.mailThrows) throw new Error("network");
        if (state.mailResult === "queued") outbox.push(m);
        return state.mailResult;
      },
    },
    files: {
      size: async (r: Release) => (r.catalog ? state.stored[r.objectPath]?.bytes ?? null : state.fileBytes),
      sha256: async (r: Release) => (state.hashed++, r.catalog ? state.stored[r.objectPath]?.sha256 ?? null : release.sha256),
      sign: async (r: Release) => `/storage/v1/object/sign/${r.bucket}/${r.objectPath}?token=signed-${++state.signed}`,
    },
    tracks: { bySlug: async (slug) => state.tracks[slug] ?? null },
  };
  const ask = (email: unknown, extra: Record<string, unknown> = {}) => requestLink({ slug: "bet-on-her", email, ...extra }, deps);
  const tokenOf = (i: number) => String(outbox[i].data.downloadUrl).split("#t=")[1];
  const later = (ms: number) => (state.now = new Date(state.now.getTime() + ms));
  return { deps, requests, links, outbox, state, ask, tokenOf, later };
}

let w: ReturnType<typeof world>;
beforeEach(() => (w = world()));

describe("email validation", () => {
  it("accepts a normal address and normalizes case and spaces", () => {
    expect(normalizeEmail("  Fan@Example.COM ")).toBe("fan@example.com");
  });
  it.each(["", "fan", "fan@", "@example.com", "fan@example", "fan @example.com", "fan@exa mple.com", "a@b.c\nbcc:x@y.z", `${"a".repeat(65)}@example.com`, `${"a".repeat(250)}@example.com`, null, 42, { email: "a@b.co" }])("rejects %j", (bad) => {
    expect(normalizeEmail(bad)).toBeNull();
  });
  it("answers 400 and sends nothing for a bad address", async () => {
    const r = await w.ask("not-an-email");
    expect(r).toEqual({ status: 400, body: { error: "invalid_email" } });
    expect(w.outbox).toHaveLength(0);
    expect(w.requests).toHaveLength(0);
  });
  it("only knows the Bet On Her release", async () => {
    expect((await requestLink({ slug: "limitless", email: "fan@example.com" }, w.deps)).status).toBe(404);
  });
});

describe("signup and delivery", () => {
  it("sends one email with a private link to this site and stores only the token's hash", async () => {
    const r = await w.ask("Fan@Example.com", { origin: "https://mrcap1.com" });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(w.outbox).toHaveLength(1);
    const mail = w.outbox[0];
    expect(mail.to).toBe("fan@example.com");
    expect(mail.template).toBe("bet-on-her-download");
    expect(mail.data.downloadUrl).toMatch(/^https:\/\/mrcap1\.com\/bet-on-her\/download#t=[A-Za-z0-9_-]{43}$/);
    expect(mail.data.hoursValid).toBe(24);
    const token = w.tokenOf(0);
    expect(w.links[0].token_hash).toBe(await sha256Hex(token));
    expect(JSON.stringify(w.links)).not.toContain(token);
    expect(w.links[0].expires_at.getTime() - w.state.now.getTime()).toBe(LINK_TTL_MS);
  });

  it("never returns the address, the token or whether the address is known", async () => {
    const first = await w.ask("fan@example.com");
    const again = await w.ask("fan@example.com");
    expect(again).toEqual(first);
    expect(JSON.stringify(first)).not.toMatch(/fan@|#t=|token/);
  });

  it("points the emailed link at the live site when the caller's origin is not this site", async () => {
    await w.ask("fan@example.com", { origin: "https://evil.example" });
    expect(String(w.outbox[0].data.downloadUrl).startsWith("https://mrcap1.com/")).toBe(true);
    expect(siteOrigin("https://mrcap1.com.evil.example")).toBe(DEFAULT_ORIGIN);
    expect(siteOrigin("https://other-app.lovable.app")).toBe(DEFAULT_ORIGIN);
    expect(siteOrigin("https://id-preview-14--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app")).toBe("https://id-preview-14--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app");
  });

  it("drops a bot that fills the hidden field, with the usual answer", async () => {
    const r = await w.ask("fan@example.com", { website: "http://spam.example" });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(w.outbox).toHaveLength(0);
    expect(w.requests).toHaveLength(0);
  });
});

describe("marketing opt-in stays separate", () => {
  it("is off unless the box is ticked, and the download is sent either way", async () => {
    await w.ask("quiet@example.com");
    await w.ask("loud@example.com", { marketingConsent: true });
    expect(w.outbox).toHaveLength(2);
    expect(w.requests.find((r) => r.email === "quiet@example.com")).toMatchObject({ marketing_consent: false, consent_at: null });
    expect(w.requests.find((r) => r.email === "loud@example.com")).toMatchObject({ marketing_consent: true, consent_at: w.state.now });
  });
  it("only a real true counts as consent", async () => {
    await w.ask("a@example.com", { marketingConsent: "true" });
    await w.ask("b@example.com", { marketingConsent: 1 });
    expect(w.requests.every((r) => !r.marketing_consent)).toBe(true);
  });
  it("a later request without the box does not withdraw an earlier opt-in, and one with it adds it", async () => {
    await w.ask("fan@example.com", { marketingConsent: true });
    w.later(RESEND_COOLDOWN_MS + 1);
    await w.ask("fan@example.com");
    expect(w.requests[0].marketing_consent).toBe(true);
    await w.ask("late@example.com");
    await w.ask("late@example.com", { marketingConsent: true });
    expect(w.requests[1].marketing_consent).toBe(true);
    expect(w.requests).toHaveLength(2);
  });
});

describe("repeat requests", () => {
  it("keeps one signup per address and does not email twice inside ten minutes", async () => {
    await w.ask("fan@example.com");
    w.later(RESEND_COOLDOWN_MS - 1000);
    await w.ask("FAN@example.com ");
    expect(w.requests).toHaveLength(1);
    expect(w.outbox).toHaveLength(1);
  });
  it("issues a fresh link after ten minutes and the earlier link still works until it expires", async () => {
    await w.ask("fan@example.com");
    w.later(RESEND_COOLDOWN_MS + 1);
    await w.ask("fan@example.com");
    expect(w.outbox).toHaveLength(2);
    expect(w.tokenOf(1)).not.toBe(w.tokenOf(0));
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(200);
    expect((await redeem({ token: w.tokenOf(1) }, w.deps)).status).toBe(200);
  });
  it(`stops at ${MAX_EMAILS_PER_DAY} emails to one address in a day, then allows more the next day`, async () => {
    for (let i = 0; i < MAX_EMAILS_PER_DAY + 3; i++) {
      expect((await w.ask("fan@example.com")).status).toBe(200);
      w.later(RESEND_COOLDOWN_MS + 1);
    }
    expect(w.outbox).toHaveLength(MAX_EMAILS_PER_DAY);
    w.later(24 * 3600 * 1000);
    await w.ask("fan@example.com");
    expect(w.outbox).toHaveLength(MAX_EMAILS_PER_DAY + 1);
  });
});

describe("fails closed", () => {
  it("is closed when the approved file is missing or is not the approved size", async () => {
    w.state.fileBytes = null;
    expect(await readiness(release, w.deps)).toEqual({ ready: false, file: false, email: true });
    expect(await w.ask("fan@example.com")).toEqual({ status: 503, body: { error: "not_ready" } });
    w.state.fileBytes = release.bytes - 1;
    expect((await w.ask("fan@example.com")).status).toBe(503);
    expect(w.outbox).toHaveLength(0);
    expect(w.requests).toHaveLength(0);
  });
  it("is closed when email sending is not set up", async () => {
    w.state.mailConfigured = false;
    expect((await readiness(release, w.deps)).ready).toBe(false);
    expect((await w.ask("fan@example.com")).status).toBe(503);
    expect(w.requests).toHaveLength(0);
  });
  it("reports a failed send, keeps no link and lets the fan retry straight away", async () => {
    w.state.mailResult = "failed";
    expect(await w.ask("fan@example.com")).toEqual({ status: 503, body: { error: "delivery_unavailable" } });
    w.state.mailResult = "queued";
    w.state.mailThrows = true;
    expect((await w.ask("fan@example.com")).status).toBe(503);
    expect(w.links).toHaveLength(0);
    w.state.mailThrows = false;
    expect((await w.ask("fan@example.com")).status).toBe(200);
    expect(w.outbox).toHaveLength(1);
  });
  it("says so when an address has unsubscribed from all mail, and keeps no link", async () => {
    w.state.mailResult = "suppressed";
    expect(await w.ask("fan@example.com")).toEqual({ status: 422, body: { error: "undeliverable" } });
    expect(w.links).toHaveLength(0);
  });
});

describe("the private download link", () => {
  beforeEach(async () => void (await w.ask("fan@example.com")));

  it("gives a two-minute signed path to the private MP3 with a readable file name", async () => {
    const r = await redeem({ token: w.tokenOf(0) }, w.deps);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, filename: "Mr. CAP ft. Billy Cook - Bet On Her.mp3", expiresIn: SIGNED_URL_SECONDS });
    expect(String(r.body.path)).toContain("/storage/v1/object/sign/release-downloads/bet-on-her/Bet-On-Her.mp3?token=");
    expect(SIGNED_URL_SECONDS).toBe(120);
  });
  it.each(["", "short", "x".repeat(43) + "!", "a".repeat(44), null, 12, "../../etc/passwd"])("refuses a malformed token %j", async (token) => {
    expect((await redeem({ token }, w.deps)).status).toBe(404);
  });
  it("refuses a well-formed token nobody was sent", async () => {
    expect(await redeem({ token: "A".repeat(43) }, w.deps)).toEqual({ status: 404, body: { error: "invalid_link" } });
    expect(w.state.signed).toBe(0);
  });
  it("works until 24 hours pass, then is refused as expired", async () => {
    w.later(LINK_TTL_MS - 1000);
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(200);
    w.later(1000);
    const r = await redeem({ token: w.tokenOf(0) }, w.deps);
    expect(r).toEqual({ status: 410, body: { error: "expired", slug: "bet-on-her" } });
    expect(w.state.signed).toBe(1);
  });
  it(`works ${MAX_DOWNLOADS_PER_LINK} times and no more`, async () => {
    for (let i = 0; i < MAX_DOWNLOADS_PER_LINK; i++) expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(200);
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(429);
    expect(w.links[0].download_count).toBe(MAX_DOWNLOADS_PER_LINK);
    expect(w.state.signed).toBe(MAX_DOWNLOADS_PER_LINK);
  });
  it("uses nothing up when the file has gone missing", async () => {
    w.state.fileBytes = null;
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(503);
    expect(w.links[0].download_count).toBe(0);
  });
});

describe("what is wired where", () => {
  const read = (p: string) => readFileSync(p, "utf8");

  it("points at the approved MP3, never the master", () => {
    expect(release.sha256).toBe("2d0498b297fafc91a36ef05384746cd9f5a5ac466a89a9c8886c664887149ba4");
    expect(release.bytes).toBe(10591357);
    expect(release.objectPath.endsWith(".mp3")).toBe(true);
    expect(release.bucket).toBe("release-downloads");
    expect(JSON.stringify(release)).not.toMatch(/wav|master/i);
  });
  it("registers the delivery email and never logs an address or token", () => {
    expect(read("supabase/functions/_shared/transactional-email-templates/registry.ts")).toContain("'bet-on-her-download': betOnHerDownload");
    const fn = read("supabase/functions/release-download/index.ts");
    for (const line of fn.split("\n").filter((l) => /console\./.test(l))) expect(line).not.toMatch(/`|,\s*_?e\b|\{[^}]*(email|token|recipient|\bto\b|origin)[^}]*\}/);
    expect(read("supabase/functions/_shared/release-download/core.ts")).not.toMatch(/console\./);
  });
  it("keeps both tables closed to the public and to signed-in visitors", () => {
    const name = readdirSync("drizzle/migrations").find((f) => f.endsWith("_release_download_signups.sql"))!;
    const sql = read(`drizzle/migrations/${name}`);
    expect(sql.match(/ENABLE ROW LEVEL SECURITY/g)).toHaveLength(2);
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).not.toMatch(/TO (anon|authenticated|public)/i);
    expect(sql).not.toMatch(/storage\.|auth\./);
  });
  it("offers no raw audio download on the release page and keeps the exact OpenSea link", () => {
    const page = read("src/pages/BetOnHer.tsx");
    expect(page).not.toMatch(/download=/);
    expect(page).not.toMatch(/href=\{AUDIO_URL\}/);
    expect(FREE_RELEASE.nftUrl).toBe("https://opensea.io/item/ethereum/0x495f947276749ce646f68ac8c248420045cb7b5e/111525374491507330879718694062290749651333153209192724132274812144842719625316");
    expect(FREE_RELEASE.isrc).toBe("QT6WA2645453");
  });
  it("shows no price on the Bet On Her record and leaves every other single's price alone", () => {
    const t = (slug: string) => ({ id: slug, title: slug, slug, artist: "Mr. CAP", release_year: 2026, album_id: null, audio_url: "x.mp3", price_cents: 99, featured_artists: null }) as unknown as Track;
    expect(singleSleeve(t("bet-on-her"))).toMatchObject({ priceCents: 0, freeHref: "/bet-on-her#free-download" });
    expect(singleSleeve(t("my-world")).priceCents).toBe(99);
    expect(singleSleeve(t("my-world")).freeHref).toBeUndefined();
    expect(isFreeDownloadSlug("bet-on-her")).toBe(true);
    expect(isFreeDownloadSlug("hands-on-remix")).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// Catalog singles: the same flow, with every detail read from the song's own catalog row.
// ---------------------------------------------------------------------------------------------

const SHA = "a".repeat(64);
const single = (over: Partial<TrackRow> = {}): TrackRow => ({
  slug: "example-single", title: "Example Single", artist: "Mr. CAP", featured_artists: "Guest One X Guest Two", isrc: "QT6WA2700001",
  album_id: null, is_public: true, requires_nft: false, price_cents: 0, free_mp3_sha256: SHA, free_mp3_bytes: 7000000, ...over,
});
const PATH = "example-single/QT6WA2700001.mp3";

describe("which catalog songs are given away", () => {
  it("builds the release from the row: private path from slug and ISRC, its own size, fingerprint, name and page", () => {
    expect(catalogRelease(single())).toEqual({
      slug: "example-single", title: "Example Single", artist: "Mr. CAP ft. Guest One X Guest Two",
      bucket: "release-downloads", objectPath: PATH, bytes: 7000000, sha256: SHA,
      filename: "Mr. CAP ft. Guest One X Guest Two - Example Single.mp3",
      template: "free-mp3-download", pagePath: "/track/example-single/download", catalog: true,
    });
  });
  it.each<[string, Partial<TrackRow>]>([
    ["not opted in", { free_mp3_sha256: null, free_mp3_bytes: null }],
    ["a fingerprint without a size", { free_mp3_bytes: null }],
    ["a size of zero", { free_mp3_bytes: 0 }],
    ["a fingerprint that is not 64 lowercase hex", { free_mp3_sha256: "A".repeat(64) }],
    ["a short fingerprint", { free_mp3_sha256: "abc" }],
    ["a song with a price", { price_cents: 99 }],
    ["an album track", { album_id: "11111111-1111-1111-1111-111111111111" }],
    ["an NFT gated song", { requires_nft: true }],
    ["a private song", { is_public: false }],
    ["no ISRC", { isrc: null }],
    ["an ISRC with a path in it", { isrc: "../QT6WA27000" }],
    ["a lowercase ISRC", { isrc: "qt6wa2700001" }],
    ["a slug with a path in it", { slug: "../bet-on-her" }],
    ["Bet On Her's own slug, which keeps its fixed entry", { slug: "bet-on-her" }],
    ["no title", { title: "  " }],
  ])("refuses %s", (_why, over) => {
    expect(catalogRelease(single(over))).toBeNull();
  });
  it("lets only the owner's check see a single before it is public", () => {
    expect(catalogRelease(single({ is_public: false }), { staged: true })?.slug).toBe("example-single");
    expect(catalogRelease(single({ is_public: false, price_cents: 99 }), { staged: true })).toBeNull();
  });
  it("keeps the saved file name free of path and control characters", () => {
    const r = catalogRelease(single({ title: 'A/B\\C: "D"\n<E>', artist: "Mr. CAP", featured_artists: null }))!;
    expect(r.filename).toBe("Mr. CAP - A B C D E.mp3");
  });
  it("never treats an object property name as a release", async () => {
    for (const slug of ["constructor", "__proto__", "toString", "", 7, null]) expect(await findRelease(slug, w.deps)).toBeNull();
    expect((await findRelease("bet-on-her", w.deps))?.template).toBe("bet-on-her-download");
  });
  it("the page shows the offer for the same songs the server accepts", () => {
    const row = single();
    expect(catalogOffer({ ...row, cover_art_url: "/c.webp" })).toMatchObject({ slug: "example-single", href: "/track/example-single#free-download", downloadPage: "/track/example-single/download", artist: "Mr. CAP ft. Guest One X Guest Two", cover: "/c.webp", bytes: 7000000 });
    for (const over of [{ price_cents: 99 }, { album_id: "x" }, { requires_nft: true }, { free_mp3_sha256: null }, { isrc: null }, { is_public: false }, { slug: "bet-on-her" }] as Partial<TrackRow>[]) {
      expect(catalogOffer(single(over))).toBeNull();
      expect(catalogRelease(single(over))).toBeNull();
    }
    expect(freeOffer(single({ slug: "bet-on-her", price_cents: 99 }))?.href).toBe("/bet-on-her#free-download");
  });
});

describe("a catalog single by email", () => {
  const ask = (email: unknown, extra: Record<string, unknown> = {}) => requestLink({ slug: "example-single", email, ...extra }, w.deps);
  beforeEach(() => {
    w.state.tracks["example-single"] = single();
    w.state.stored[PATH] = { bytes: 7000000, sha256: SHA };
  });

  it("emails a link to that song's own page, named from the catalog, with the shared template", async () => {
    // title and artist in the request are ignored: only the catalog row names the song
    const r = await ask("Fan@Example.com", { origin: "https://mrcap1.com", title: "Hacked", artist: "Someone Else", template: "bet-on-her-download" });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(w.outbox).toHaveLength(1);
    const mail = w.outbox[0];
    expect(mail.to).toBe("fan@example.com");
    expect(mail.template).toBe("free-mp3-download");
    expect(mail.data).toEqual({
      downloadUrl: expect.stringMatching(/^https:\/\/mrcap1\.com\/track\/example-single\/download#t=[A-Za-z0-9_-]{43}$/),
      hoursValid: 24, title: "Example Single", artist: "Mr. CAP ft. Guest One X Guest Two",
    });
  });
  it("redeems to the private <slug>/<ISRC>.mp3 object with the song's own file name", async () => {
    await ask("fan@example.com");
    const r = await redeem({ token: w.tokenOf(0) }, w.deps);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ slug: "example-single", filename: "Mr. CAP ft. Guest One X Guest Two - Example Single.mp3", expiresIn: 120 });
    expect(String(r.body.path)).toContain(`/storage/v1/object/sign/release-downloads/${PATH}?token=`);
  });
  it("keeps each song's signups, links and Bet On Her apart", async () => {
    await ask("fan@example.com", { marketingConsent: true });
    await w.ask("fan@example.com");
    expect(w.requests.map((r) => [r.slug, r.marketing_consent])).toEqual([["example-single", true], ["bet-on-her", false]]);
    expect(w.outbox.map((m) => m.template)).toEqual(["free-mp3-download", "bet-on-her-download"]);
    expect(Object.keys(w.outbox[1].data).sort()).toEqual(["downloadUrl", "hoursValid"]);
    expect(String((await redeem({ token: w.tokenOf(0) }, w.deps)).body.path)).toContain(PATH);
    expect(String((await redeem({ token: w.tokenOf(1) }, w.deps)).body.path)).toContain("bet-on-her/Bet-On-Her.mp3");
  });
  it("marketing consent is off unless ticked, and rate limits still apply", async () => {
    await ask("fan@example.com");
    expect(w.requests[0].marketing_consent).toBe(false);
    await ask("fan@example.com");
    expect(w.outbox).toHaveLength(1);
    await ask("fan@example.com", { website: "http://spam.example" });
    expect(w.outbox).toHaveLength(1);
  });
  it.each<[string, () => void]>([
    ["the file is missing", () => delete w.state.stored[PATH]],
    ["the file is the wrong size", () => (w.state.stored[PATH].bytes = 6999999)],
    ["the file is the right size but not the approved copy", () => (w.state.stored[PATH].sha256 = "b".repeat(64))],
  ])("stays closed and sends nothing when %s", async (_why, breakIt) => {
    breakIt();
    expect((await readiness(catalogRelease(single())!, w.deps)).ready).toBe(false);
    expect(await ask("fan@example.com")).toEqual({ status: 503, body: { error: "not_ready" } });
    expect(w.outbox).toHaveLength(0);
    expect(w.requests).toHaveLength(0);
  });
  it("refuses a song that is not opted in, is unknown, or is private, with the same answer", async () => {
    w.state.tracks["my-world"] = single({ slug: "my-world", price_cents: 99, free_mp3_sha256: null, free_mp3_bytes: null });
    w.state.tracks["staged"] = single({ slug: "staged", is_public: false });
    for (const slug of ["my-world", "staged", "nope"]) {
      expect(await requestLink({ slug, email: "fan@example.com" }, w.deps)).toEqual({ status: 404, body: { error: "unknown_release" } });
    }
    expect(w.outbox).toHaveLength(0);
  });
  it("an emailed link stops working the moment the song stops being eligible or its file changes", async () => {
    await ask("fan@example.com");
    const token = w.tokenOf(0);
    w.state.tracks["example-single"] = single({ price_cents: 99 });
    expect(await redeem({ token }, w.deps)).toEqual({ status: 404, body: { error: "invalid_link" } });
    w.state.tracks["example-single"] = single({ is_public: false });
    expect((await redeem({ token }, w.deps)).status).toBe(404);
    w.state.tracks["example-single"] = single();
    w.state.stored[PATH].sha256 = "c".repeat(64);
    expect((await redeem({ token }, w.deps)).status).toBe(503);
    expect(w.links[0].download_count).toBe(0);
    expect(w.state.signed).toBe(0);
    w.state.stored[PATH].sha256 = SHA;
    expect((await redeem({ token }, w.deps)).status).toBe(200);
  });
  it("expiry and the download limit apply to catalog links too", async () => {
    await ask("fan@example.com");
    for (let i = 0; i < MAX_DOWNLOADS_PER_LINK; i++) expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(200);
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(429);
    w.later(LINK_TTL_MS);
    expect((await redeem({ token: w.tokenOf(0) }, w.deps)).status).toBe(410);
  });
  it("Bet On Her is still checked by size alone, as before", async () => {
    await w.ask("fan@example.com");
    await redeem({ token: w.tokenOf(0) }, w.deps);
    expect(w.state.hashed).toBe(0);
  });
});

describe("catalog singles on the site", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  const t = (over: Record<string, unknown>) => ({ id: "t", title: "Example Single", slug: "example-single", artist: "Mr. CAP", release_year: 2027, album_id: null, audio_url: "x.mp3", price_cents: 0, featured_artists: null, isrc: "QT6WA2700001", is_public: true, requires_nft: false, free_mp3_sha256: SHA, free_mp3_bytes: 7000000, ...over }) as unknown as Track;

  it("the store shows no price and a free MP3 link for an opted-in single only", () => {
    expect(singleSleeve(t({}))).toMatchObject({ priceCents: 0, freeHref: "/track/example-single#free-download", href: "/track/example-single" });
    expect(singleSleeve(t({ free_mp3_sha256: null, free_mp3_bytes: null, price_cents: 99 }))).toMatchObject({ priceCents: 99 });
    expect(singleSleeve(t({ free_mp3_sha256: null, free_mp3_bytes: null, price_cents: 99 })).freeHref).toBeUndefined();
  });
  it("the database only accepts the opt-in on a zero-priced standalone single with an ISRC", () => {
    const name = readdirSync("drizzle/migrations").find((f) => f.endsWith("_tracks_free_mp3_opt_in.sql"))!;
    const sql = read(`drizzle/migrations/${name}`);
    expect(sql).toMatch(/price_cents = 0\s+AND album_id IS NULL\s+AND requires_nft = false/);
    expect(sql).toContain("free_mp3_sha256 ~ '^[0-9a-f]{64}$'");
    expect(sql).not.toMatch(/\b(UPDATE|DELETE|DROP|INSERT)\b/);
  });
  it("registers the shared email and the download page, and leaves Bet On Her's in place", () => {
    const registry = read("supabase/functions/_shared/transactional-email-templates/registry.ts");
    expect(registry).toContain("'free-mp3-download': freeMp3Download");
    expect(registry).toContain("'bet-on-her-download': betOnHerDownload");
    const app = read("src/App.tsx");
    expect(app).toContain('path="/track/:trackSlug/download"');
    expect(app).toContain('path="/bet-on-her/download"');
    expect(read("src/pages/TrackDownload.tsx")).toMatch(/noIndex/);
  });
});

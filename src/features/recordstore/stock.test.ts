import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { archiveSingles } from "@/content/discography";
import { coverLarge, coverThumb } from "@/components/music/catalog";
import { archiveSleeves, buildCrate, cdAlbums, nextSleeve, priceLabel, singleSections, type Card } from "./stock";
import { detent, makePlan, uOfCard, uOfStop, whereAt, STOPS } from "./shop/path";
import type { Album, Track } from "@/stores/playerStore";

const album = (id: string, year: number) => ({ id, title: id, slug: id, artist: "Mr. CAP", release_year: year, cover_art_url: null, price_cents: 999 }) as unknown as Album;
const track = (id: string, year: number | null, album_id: string | null = null, n: number | null = null, audio = true) =>
  ({ id, title: id, slug: id, artist: "Mr. CAP", release_year: year, album_id, track_number: n, audio_url: audio ? "x.mp3" : null, price_cents: 99, featured_artists: null }) as unknown as Track;

const albums = [album("ties", 2024), album("ism", 2019), album("pimp", 2006), album("one", 2005)];
const tracks = [track("a", 2026), track("b", 2026), track("t2", 2024, "ties", 2), track("t1", 2024, "ties", 1), track("c", 2023, null, null, false)];

const own = (cards: Card[]) => cards.filter((c) => c.type === "divider" || !archiveSleeves(albums, tracks).some((s) => s.id === c.sleeve.id));

describe("the crate", () => {
  const cards = own(buildCrate(albums, tracks));
  it("files albums first, then singles behind their year", () => {
    expect(cards.map((c) => (c.type === "divider" ? `[${c.label}]` : c.sleeve.title))).toEqual(["[ALBUMS]", "ties", "ism", "pimp", "one", "[2026]", "a", "b", "[2024]", "[2023]", "c", "[2021]", "[2012-19]"]);
  });
  it("puts album tracks in order and marks what can't be played", () => {
    const ties = cards[1];
    expect(ties.type === "sleeve" && ties.sleeve.tracks.map((t) => t.id)).toEqual(["t1", "t2"]);
    const c = cards[10];
    expect(c.type === "sleeve" && c.sleeve.playable).toEqual([]);
  });
  it("never lands on a divider", () => {
    expect(nextSleeve(cards, 0)).toBe(1);
    expect(nextSleeve(cards, 8)).toBe(10);
    expect(nextSleeve(cards, 99)).toBe(10);
  });
  it("keeps the CD rack to the 2000s", () => {
    expect(cdAlbums(albums, tracks).map((s) => s.title)).toEqual(["one", "pimp"]);
  });
  it("shows no price rather than a zero", () => {
    expect(priceLabel(999)).toBe("$9.99");
    expect(priceLabel(0)).toBe("");
  });
});

describe("singles from the Discography", () => {
  const on = (title: string, slug: string, album: string | null, audio = true) => ({ ...track(slug, 2025, album, 1, audio), title });
  // the way the live catalog names them
  const live = [
    on("Social Media is a Ho Stroll", "social-media-is-a-ho-stroll", null, false), on("Dippin Thru the Metaverse", "dippin-thru-the-metaverse", null), on("Southern Sounds (Ultra ISM)", "southern-sounds-ultra-ism", null, false),
    on("H-Town Represent", "h-town-represent", null, false), on("Limitless", "limitless", null), { ...on("Hands On (Remix)", "hands-on-remix", null), release_year: 2018 }, on("Today Was a Great Day", "today-was-a-great-day", null), on("Big Navi (L.A. Remix)", "big-navi-la-remix", null),
    on("Unsolved Mysteries", "unsolved-mysteries", null), on("Bout to Blow", "bout-to-blow", null), on("Put The Dope Down", "put-the-dope-down", null),
    on("Bet On Me", "bet-on-me", "ties"), on("Capism", "capism", "ism"), on("Live My Life", "live-my-life", "ism"),
  ];
  const extra = archiveSleeves(albums, live);
  it("adds what the catalog is missing, and nothing twice", () => {
    expect(extra.map((s) => s.title)).toEqual(["Bet'n On Me", "Where the Bag At (Extended)", "No More Bloodshed", "Capism", "I Ain't F*n With You Devils", "2 Minute Flow", "Live My Life (We Hustle All Day, We Hustle All Night)", "Cap International", "Pyrex (Egg Beater In Hand)"]);
    const all = singleSections(albums, live).flatMap((x) => x.sleeves);
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
    expect(all.length).toBe(live.filter((t) => !t.album_id).length + 9);
  });
  it("leaves no single off the shelves", () => {
    const n = singleSections(albums, live).flatMap((x) => x.sleeves).length;
    const songs = new Set(archiveSingles.flatMap((y) => y.tracks.map((t) => t.title)));
    expect(n).toBe(songs.size);
  });
  it("plays and sells a single from its album when that is where it lives", () => {
    const s = extra.find((x) => x.title === "Bet'n On Me")!;
    expect([s.id, s.playable[0].slug, s.priceCents, s.note, s.year]).toEqual(["bet-on-me", "bet-on-me", 99, "Plays from the album ties.", 2024]);
  });
  it("plays Cap International in full and never puts a price on it", () => {
    const s = extra.find((x) => x.title === "Cap International")!;
    expect(s.playable[0]).toMatchObject({ free: true, title: "Cap International", release_year: 2012 });
    expect(s.playable[0].audio_url).toMatch(/cap-international\.mp3$/);
    expect(s.priceCents).toBe(0);
  });
  it("lists Hands On with its supplied credits and artwork", () => {
    const s = archiveSingles.find((y) => y.year === "2018")!.tracks.find((t) => t.title === "Hands On (Remix)")!;
    expect(s).toMatchObject({ artist: "Touch & Mr. CAP", slug: "hands-on-remix", isrc: "QT6WA1874965" });
    for (const u of [coverThumb(s.cover), coverLarge(s.cover)]) expect(fs.existsSync(`public${u}`), u).toBe(true);
  });
  it("says so when there is nothing to play", () => {
    for (const t of ["Pyrex (Egg Beater In Hand)", "2 Minute Flow", "No More Bloodshed"]) expect(extra.find((s) => s.title === t)!.playable).toEqual([]);
  });
  it("spells the name one way", () => {
    for (const s of extra) expect(s.credit).not.toMatch(/Mr\.? Cap\b/);
  });
  it("files the older ones together", () => {
    const last = singleSections(albums, live).slice(-1)[0];
    expect([last.label, last.name, last.sleeves.length]).toEqual(["2012-18", "Singles, 2012 to 2018", 8]);
  });
  it("has the art for every one of them", () => {
    for (const s of extra) for (const u of [coverThumb(s.cover), coverLarge(s.cover)]) expect(fs.existsSync(`public${u}`), u).toBe(true);
  });
});

describe("the walk", () => {
  const plan = makePlan(25);
  it("stands at every stop it is sent to", () => {
    for (const s of STOPS) {
      const w = whereAt(plan, uOfStop(plan, s.id));
      expect(w.stop).toBe(s.id);
      expect(w.t).toBe(1);
    }
  });
  it("finds every record in the crate", () => {
    for (let i = 0; i < 25; i++) expect(whereAt(plan, uOfCard(plan, i)).card).toBeCloseTo(i, 6);
  });
  it("only moves forward as the page scrolls", () => {
    let last = -1;
    for (let u = 0; u <= plan.total; u += 0.01) {
      const w = whereAt(plan, u);
      expect(w.leg + w.t).toBeGreaterThanOrEqual(last - 1e-9);
      last = w.leg + w.t;
    }
  });
  it("never leaves a record halfway over", () => {
    for (let x = 0; x < 6; x += 0.01) {
      const rest = detent(x);
      expect(Math.abs(rest - Math.round(rest))).toBeLessThan(0.12);
      expect(Math.abs(rest - x)).toBeLessThanOrEqual(0.5);
    }
    expect(detent(4)).toBe(4);
  });
});
